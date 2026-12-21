// Optional documentation fixtures. A normal build has no capture implementation.
#[tauri::command]
fn capture_demo(window: tauri::WebviewWindow, index: u8) -> Result<(), String> {
    #[cfg(not(feature = "screens"))]
    {
        let _ = (window, index);
        Err("disabled".into())
    }
    #[cfg(feature = "screens")]
    {
        use webview2_com::{
            CapturePreviewCompletedHandler,
            Microsoft::Web::WebView2::Win32::COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
        };
        use windows::{core::HSTRING, Win32::UI::Shell::SHCreateStreamOnFileEx};
        if !preview() || index > 8 {
            return Err("preview".into());
        }
        let file = resolve_app_data_dir().join(format!("screen-{}.png", index));
        window
            .with_webview(move |w| unsafe {
                let stream =
                    SHCreateStreamOnFileEx(&HSTRING::from(file.as_os_str()), 0x1011, 0, true, None)
                        .unwrap();
                let done = CapturePreviewCompletedHandler::create(Box::new(|r| r));
                w.controller()
                    .CoreWebView2()
                    .unwrap()
                    .CapturePreview(
                        COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
                        &stream,
                        &done,
                    )
                    .unwrap();
            })
            .map_err(|e| e.to_string())
    }
}
