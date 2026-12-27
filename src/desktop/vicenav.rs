//! Fixed-origin ViceNav client. WebView and portable profiles never receive a session token.
use serde_json::{json, Value};
use std::{
    ffi::c_void,
    ptr::{null, null_mut},
    sync::Mutex,
    time::{Duration, Instant},
};
use windows_sys::Win32::{Networking::WinHttp::*, Security::Credentials::*};

#[path="marker_report.rs"]
pub mod marker_report;

type Reply<T> = Result<T, &'static str>;
static SESSION: Mutex<Option<(Instant, String)>> = Mutex::new(None);

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}
struct Handle(*mut c_void);
impl Handle {
    fn new(ptr: *mut c_void) -> Reply<Self> {
        if ptr.is_null() {
            Err("network")
        } else {
            Ok(Self(ptr))
        }
    }
}
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            WinHttpCloseHandle(self.0);
        }
    }
}

// Local requests have no credentials, proxy, redirects or cookies. No user-provided URLs.
fn send(
    local: Option<u16>,
    path: &str,
    body: Option<&[u8]>,
    token: Option<&str>,
    limit: usize,
) -> Reply<(u32, String)> {
    let (host, port, access, flags) = match local {
        Some(p @ 8080..=8089) if token.is_none() && body.is_none() => {
            ("127.0.0.1", p, WINHTTP_ACCESS_TYPE_NO_PROXY, 0)
        }
        None => (
            "vicenav.ru",
            443,
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            WINHTTP_FLAG_SECURE,
        ),
        _ => return Err("invalid"),
    };
    let mut headers = "Cache-Control: no-cache\r\nAccept-Encoding: identity\r\n".to_string();
    if local.is_none() {
        headers.push_str("X-ViceNav: 1\r\nX-ViceNav-Client: desktop\r\n");
        if body.is_some() {
            headers.push_str("Content-Type: application/json\r\n");
        }
        if let Some(t) = token {
            headers.push_str(&format!("X-ViceNav-Token: {t}\r\n"));
        }
    }
    let method = if body.is_some() { "POST" } else { "GET" };
    let data = body.unwrap_or_default();
    if data.len() > 1_500_000 {
        return Err("size");
    }
    // Synchronous WinHTTP copies strings during each call. Handles drop in reverse order.
    unsafe {
        let session = Handle::new(WinHttpOpen(
            wide("ViceMeridian/2").as_ptr(),
            access,
            null(),
            null(),
            0,
        ))?;
        let timeout = if local.is_some() { 3500 } else { 12000 };
        if WinHttpSetTimeouts(session.0, 5000, timeout, timeout, timeout) == 0 {
            return Err("network");
        }
        let conn = Handle::new(WinHttpConnect(session.0, wide(host).as_ptr(), port, 0))?;
        let request = Handle::new(WinHttpOpenRequest(
            conn.0,
            wide(method).as_ptr(),
            wide(path).as_ptr(),
            null(),
            null(),
            null(),
            flags,
        ))?;
        let disable =
            WINHTTP_DISABLE_COOKIES | WINHTTP_DISABLE_REDIRECTS | WINHTTP_DISABLE_AUTHENTICATION;
        if WinHttpSetOption(
            request.0,
            WINHTTP_OPTION_DISABLE_FEATURE,
            (&disable as *const u32).cast(),
            4,
        ) == 0
        {
            return Err("network");
        }
        let hdr = wide(&headers);
        if WinHttpSendRequest(
            request.0,
            hdr.as_ptr(),
            (hdr.len() - 1) as u32,
            if data.is_empty() {
                null()
            } else {
                data.as_ptr().cast()
            },
            data.len() as u32,
            data.len() as u32,
            0,
        ) == 0
            || WinHttpReceiveResponse(request.0, null_mut()) == 0
        {
            return Err("network");
        }
        let (mut status, mut len) = (0u32, 4u32);
        if WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            (&mut status as *mut u32).cast(),
            &mut len,
            null_mut(),
        ) == 0
        {
            return Err("network");
        }
        let mut bytes = Vec::new();
        let mut buf = [0u8; 16384];
        loop {
            let mut count = 0u32;
            if WinHttpReadData(
                request.0,
                buf.as_mut_ptr().cast(),
                buf.len() as u32,
                &mut count,
            ) == 0
            {
                return Err("network");
            }
            if count == 0 {
                break;
            }
            if bytes.len() + count as usize > limit {
                return Err("size");
            }
            bytes.extend_from_slice(&buf[..count as usize]);
        }
        Ok((status, String::from_utf8(bytes).map_err(|_| "invalid")?))
    }
}

fn api_path(index: &str) -> Reply<String> {
    let release = index
        .split("href=\"/vn-")
        .skip(1)
        .find_map(|s| s.split_once('"')?.0.strip_suffix("/api.php?q=state"))
        .filter(|s| {
            !s.is_empty()
                && s.len() < 120
                && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
        })
        .ok_or("network")?;
    Ok(format!("/vn-{release}/api.php?q="))
}
fn target() -> Vec<u16> {
    wide(&format!(
        "ViceMeridian:vicenav.ru:{}",
        super::resolve_app_data_dir().display()
    ))
}
fn valid(t: &str) -> bool {
    t.len() == 64 && t.bytes().all(|c| c.is_ascii_hexdigit())
}
fn read_token() -> Option<String> {
    unsafe {
        let mut ptr = null_mut();
        if CredReadW(target().as_ptr(), CRED_TYPE_GENERIC, 0, &mut ptr) == 0 {
            return None;
        }
        let c = &*ptr;
        let value = if c.CredentialBlobSize == 64 && !c.CredentialBlob.is_null() {
            std::str::from_utf8(std::slice::from_raw_parts(c.CredentialBlob, 64))
                .ok()
                .filter(|t| valid(t))
                .map(str::to_owned)
        } else {
            None
        };
        CredFree(ptr.cast());
        value
    }
}
fn write_token(token: &str) -> Reply<()> {
    if !valid(token) {
        return Err("invalid");
    }
    let mut target = target();
    let mut name = wide("ViceNav");
    let mut bytes = token.as_bytes().to_vec();
    let credential = CREDENTIALW {
        Type: CRED_TYPE_GENERIC,
        TargetName: target.as_mut_ptr(),
        UserName: name.as_mut_ptr(),
        CredentialBlobSize: bytes.len() as u32,
        CredentialBlob: bytes.as_mut_ptr(),
        Persist: CRED_PERSIST_LOCAL_MACHINE,
        ..Default::default()
    };
    if unsafe { CredWriteW(&credential, 0) } == 0 {
        return Err("vault");
    }
    Ok(())
}
fn forget() -> Reply<()> {
    if unsafe { CredDeleteW(target().as_ptr(), CRED_TYPE_GENERIC, 0) } == 0
        && read_token().is_some()
    {
        return Err("vault");
    }
    Ok(())
}
fn request(mode: &str, body: Option<Value>) -> Reply<Value> {
    let mut cache = SESSION.lock().map_err(|_| "busy")?;
    let login = matches!(mode, "register" | "login");
    match (mode, body.is_some()) {
        ("register" | "login" | "password" | "logout", true) | ("me", false) | ("state", _) => (),
        ("forget", false) => {
            forget()?;
            return Ok(json!({"ok":true}));
        }
        _ => return Err("invalid"),
    }
    let token = if login {
        None
    } else {
        Some(read_token().ok_or("unauthorized")?)
    };
    if cache
        .as_ref()
        .is_none_or(|(at, _)| at.elapsed() > Duration::from_secs(300))
    {
        let (status, index) = send(None, "/", None, None, 256_000)?;
        if status != 200 {
            return Err("network");
        }
        *cache = Some((Instant::now(), api_path(&index)?));
    }
    let path = format!("{}{mode}", cache.as_ref().unwrap().1);
    let bytes = body.map(|v| v.to_string());
    let (status, response) = send(
        None,
        &path,
        bytes.as_deref().map(str::as_bytes),
        token.as_deref(),
        3_500_000,
    )?;
    if status == 404 || status == 405 {
        *cache = None;
    }
    if status == 401 && !login && mode != "password" {
        forget()?;
    }
    let mut v: Value = serde_json::from_str(&response).map_err(|_| "network")?;
    if !(200..300).contains(&status) {
        return Err(match v["error"].as_str().unwrap_or("") {
            "credentials" => "credentials",
            "invalid" => "invalid",
            "taken" => "taken",
            "blocked" => "blocked",
            "rate_limit" => "rate_limit",
            "conflict" => "conflict",
            "unauthorized" => "unauthorized",
            _ => match status {
                401 => "unauthorized",
                409 => "conflict",
                413 => "size",
                429 => "rate_limit",
                _ => "network",
            },
        });
    }
    let obj = v.as_object_mut().ok_or("network")?;
    let new_token = obj.remove("token");
    if login || mode == "password" {
        write_token(
            new_token
                .as_ref()
                .and_then(Value::as_str)
                .ok_or("network")?,
        )?;
    }
    if mode == "logout" {
        forget()?;
    }
    Ok(v)
}
#[tauri::command]
pub async fn cloud_request(mode: String, body: Option<Value>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || request(&mode, body))
        .await
        .map_err(|_| "worker")?
        .map_err(str::to_owned)
}
#[tauri::command]
pub async fn tracker_export(port: u16) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut result = Vec::new();
        for path in ["/api/progress", "/api/overlay/pins?full=1"] {
            let (status, text) = send(Some(port), path, None, None, 32_000_000)?;
            if status != 200 || !text.trim_start().starts_with('{') {
                return Err("network");
            }
            result.push(text);
        }
        Ok(result)
    })
    .await
    .map_err(|_| "worker")?
    .map_err(str::to_owned)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fixed_origin() {
        assert_eq!(
            api_path("<link href=\"/vn-123/logo.svg\"><link href=\"/vn-2ca5eccc9621-51848884249-1/api.php?q=state\">").unwrap(),
            "/vn-2ca5eccc9621-51848884249-1/api.php?q="
        );
        assert!(api_path("href=\"/vn-../abc/api.php?q=state\"").is_err());
        assert!(send(Some(8089), "/", None, Some("test"), 8).is_err());
        assert!(send(Some(8080), "/", Some(&[]), None, 8).is_err());
        assert!(send(Some(3000), "/", None, None, 8).is_err());
        assert!(!valid(&"\r".repeat(64)));
        assert!(request("admin", None).is_err());
    }
    #[test]
    #[ignore = "Read-only online smoke test"]
    fn deployed_api() {
        let (status, index) = send(None, "/", None, None, 256_000).unwrap();
        assert_eq!(status, 200);
        let path = api_path(&index).unwrap();
        let (code, body) = send(None, &format!("{path}state"), None, None, 64_000).unwrap();
        let response:Value=serde_json::from_str(&body).unwrap();
        assert_eq!((code,response["error"].as_str()),(401,Some("unauthorized")));
    }
}
