//! Explicit, standalone report submission. Do not attach account headers or a saved profile.
use super::{api_path, send, Reply};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Gps {
    x: f64,
    y: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    z: Option<f64>,
}
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Report {
    client_id: String,
    marker_id: String,
    kind: String,
    #[serde(default)]
    comment: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    gps: Option<Gps>,
    #[serde(skip_serializing_if = "Option::is_none")]
    photo: Option<String>,
}
fn prepare(r: Report) -> Reply<Vec<u8>> {
    if r.client_id.len() != 32
        || !r.client_id.bytes().all(|c| c.is_ascii_hexdigit())
        || r.marker_id.is_empty()
        || r.marker_id.len() > 160
        || !r
            .marker_id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_.:-".contains(&c))
        || !matches!(
            r.kind.as_str(),
            "missing" | "position" | "duplicate" | "code" | "text" | "other"
        )
        || r.comment.chars().count() > 1200
        || (r.kind == "other" && r.comment.trim().is_empty())
        || r.gps.as_ref().is_some_and(|g| {
            [g.x, g.y, g.z.unwrap_or(0.)]
                .iter()
                .any(|n| !n.is_finite() || n.abs() > 32_768.)
        })
    {
        return Err("invalid");
    }
    if let Some(photo) = &r.photo {
        let b64 = photo
            .strip_prefix("data:image/jpeg;base64,")
            .ok_or("invalid")?;
        if b64.len() > 699052 {
            return Err("invalid");
        }
        let raw = STANDARD.decode(b64).map_err(|_| "invalid")?;
        if !raw.starts_with(&[0xff, 0xd8, 0xff])
            || !raw.ends_with(&[0xff, 0xd9])
            || raw.len() > 524288
        {
            return Err("invalid");
        }
    }
    let mut value = serde_json::to_value(r).map_err(|_| "invalid")?;
    value["version"] = json!(env!("CARGO_PKG_VERSION"));
    serde_json::to_vec(&value).map_err(|_| "invalid")
}
fn receipt(status: u32, response: &str) -> Reply<Value> {
    match status {
        429 => return Err("limited"),
        503 if response.contains("photo_unavailable") => return Err("photo_unavailable"),
        400 | 409 | 413 | 422 => return Err("invalid"),
        200 | 201 => (),
        _ => return Err("network"),
    }
    let result: Value = serde_json::from_str(response).map_err(|_| "network")?;
    if result["ok"] != true {
        return Err("network");
    }
    let id = result["id"].as_u64().filter(|&n| n > 0).ok_or("network")?;
    Ok(json!({"ok":true,"id":id}))
}
#[tauri::command]
pub async fn submit_marker_report(report: Report) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = prepare(report)?;
        let (status, index) = send(None, "/", None, None, 256_000)?;
        if status != 200 {
            return Err("network");
        }
        let path = format!("{}report", api_path(&index)?);
        let (status, raw) = send(None, &path, Some(&bytes), None, 32_768)?;
        receipt(status, &raw)
    })
    .await
    .map_err(|_| "network")?
    .map_err(str::to_owned)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_explicit_fields() {
        let mut body = json!({"clientId":"0123456789abcdef0123456789abcdef","markerId":"sj_1829450578_-1313_-4581","kind":"missing","comment":"Хз что это"});
        let clean = prepare(serde_json::from_value(body.clone()).unwrap()).unwrap();
        let v: Value = serde_json::from_slice(&clean).unwrap();
        assert!(v.get("gps").is_none() && v.get("photo").is_none());
        assert_eq!(v["version"], env!("CARGO_PKG_VERSION"));
        body["gps"] = json!({"x":-1324.4,"y":-4579.6,"z":3.3});
        assert!(prepare(serde_json::from_value(body.clone()).unwrap()).is_ok());
        body["token"] = json!("never");
        assert!(serde_json::from_value::<Report>(body.clone()).is_err());
        body.as_object_mut().unwrap().remove("token");
        body["photo"] = json!("file://photo");
        assert!(prepare(serde_json::from_value(body).unwrap()).is_err());
    }
    #[test]
    fn requires_actual_receipt() {
        for status in [200, 201] {
            assert_eq!(
                receipt(status, r#"{"ok":true,"id":11,"unexpected":true}"#),
                Ok(json!({"ok":true,"id":11}))
            );
        }
        assert_eq!(receipt(429, ""), Err("limited"));
        assert!(receipt(200, "{}").is_err());
        assert!(receipt(200, r#"{"ok":true,"id":0}"#).is_err());
        assert!(receipt(201, "<html>").is_err());
    }
}
