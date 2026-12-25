//! 当日的桌面一侧：把每一条存成看得见的 .md 文件，每天留一份备份，存图、复制图片。
//! 页面只能通过下面这几个命令碰到电脑，碰不到别的文件，也没有连网的命令。
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, sync::Mutex, time::{Duration, UNIX_EPOCH}};
use tauri::{ipc::{InvokeBody, Request}, AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::DialogExt;

type Res<T> = Result<T, String>;
/// 刚在存储窗口里选定的位置。页面只说「第几个」，说不了路径
#[derive(Default)]
struct Chosen(Mutex<Vec<PathBuf>>);

const DIRS: [&str; 3] = ["纸条", "日记", "信"];
const ROOTS: [&str; 2] = ["当日全集.md", "日课.md"];
fn say<E: std::fmt::Display>(e: E) -> String { e.to_string() }
fn stem(p: &Path) -> String { p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default() }
fn seen(p: &Path) -> u64 { fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0) }
fn is_md(p: &Path) -> bool { p.extension().is_some_and(|e| e.eq_ignore_ascii_case("md")) && !p.file_name().is_some_and(|n| n.to_string_lossy().starts_with('.')) }
fn safe(name: &str) -> String { let n: String = name.chars().filter(|c| !matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') && !c.is_control()).collect(); let n = n.trim_start_matches('.').trim().trim_end_matches('.').to_string(); if n.is_empty() { "未题".into() } else { n } }
fn free(dir: &Path, name: &str, ext: &str) -> PathBuf { let mut p = dir.join(format!("{name}.{ext}")); let mut i = 2; while p.exists() { p = dir.join(format!("{name} ({i}).{ext}")); i += 1; } p }
fn plain(s: &str) -> &str { match s.rfind(" (") { Some(i) if s.ends_with(')') && s[i + 2..s.len() - 1].chars().all(|c| c.is_ascii_digit()) => &s[..i], _ => s } }
/// 先写在旁边再换过去，断电也不会剩半个文件
fn write(p: &Path, b: &[u8]) -> Res<()> {
    let tmp = p.with_file_name(format!(".{}.tmp", stem(p)));
    let done = fs::File::create(&tmp).and_then(|mut f| { use std::io::Write; f.write_all(b)?; f.sync_all() }).and_then(|_| fs::rename(&tmp, p));
    done.map_err(|e| { let _ = fs::remove_file(&tmp); say(e) })
}

fn own(app: &AppHandle) -> Res<PathBuf> { let d = app.path().app_data_dir().map_err(say)?; fs::create_dir_all(&d).map_err(say)?; Ok(d) }
fn picked(app: &AppHandle) -> Option<PathBuf> { serde_json::from_slice::<Value>(&fs::read(own(app).ok()?.join("settings.json")).ok()?).ok()?.get("folder")?.as_str().map(PathBuf::from) }
/// 「文稿/当日」，或者自己挪去的地方。打不开就报错，不悄悄换地方，免得字分在两处
fn folder(app: &AppHandle) -> Res<PathBuf> {
    #[cfg(feature = "smoke")]
    if let Ok(d) = std::env::var("DR_SMOKE") { let d = PathBuf::from(d).join("当日"); for k in DIRS { fs::create_dir_all(d.join(k)).map_err(say)?; } return Ok(d); }
    let d = match picked(app) { Some(d) => { if !d.is_dir() { return Err(format!("找不到「{}」。如果在网盘或移动硬盘里，请先接上，再打开当日。", d.display())); } d } None => app.path().document_dir().map_err(say)?.join("当日") };
    for k in DIRS { fs::create_dir_all(d.join(k)).map_err(|e| format!("「{}」不能写：{e}", d.display()))?; }
    Ok(d)
}
/// 页面给的名字只认「纸条/某某.md」这一种样子
fn inside(root: &Path, rel: &str) -> Res<PathBuf> {
    let (d, n) = rel.split_once('/').ok_or("名字不对")?;
    if !DIRS.contains(&d) || n.contains(['/', '\\']) || n.starts_with('.') || !n.to_lowercase().ends_with(".md") { return Err("名字不对".into()); }
    Ok(root.join(d).join(n))
}
fn rel(p: &Path) -> String { let d = p.parent().and_then(|d| d.file_name()).map(|s| s.to_string_lossy().into_owned()).unwrap_or_default(); format!("{d}/{}", p.file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default()) }

#[tauri::command(async)]
fn desk(app: AppHandle) -> Res<Value> {
    let root = folder(&app)?; let (mut files, mut bad) = (vec![], vec![]);
    for d in DIRS { for p in fs::read_dir(root.join(d)).map_err(say)?.flatten().map(|e| e.path()).filter(|p| is_md(p)) {
        match fs::read_to_string(&p) { Ok(t) => files.push(json!({ "rel": rel(&p), "text": t, "seen": seen(&p) })), Err(_) => bad.push(stem(&p)) }
    } }
    let note = if bad.is_empty() { String::new() } else { format!("有几个文件读不出来，原样留着：{}", bad.join("、")) };
    Ok(json!({ "folder": root, "files": files, "ke": fs::read_to_string(root.join("日课.md")).unwrap_or_default(), "note": note }))
}

/// 存一条。文件在别处被改过，就把那一份另存，两份都留
#[tauri::command(async)]
fn put_one(app: AppHandle, old: Option<String>, dir: String, want: String, text: String, seen: u64) -> Res<Value> {
    if !DIRS.contains(&dir.as_str()) { return Err("名字不对".into()); }
    let root = folder(&app)?; let want = safe(&want); let mut kept = None;
    let at = match old { Some(o) => Some(inside(&root, &o)?).filter(|p| p.exists()), None => None };
    let path = match at {
        Some(p) => {
            if seen != 0 && self::seen(&p) != seen { if let Ok(now) = fs::read_to_string(&p) { if now != text { let to = free(&root.join(&dir), &format!("{} 另一份", stem(&p)), "md"); write(&to, now.as_bytes())?; kept = Some(stem(&to)); } } }
            write(&p, text.as_bytes())?; let now = stem(&p);
            if now == want || plain(&now) == want { p } else { let to = free(&root.join(&dir), &want, "md"); fs::rename(&p, &to).map_err(say)?; to }
        }
        None => { let p = free(&root.join(&dir), &want, "md"); write(&p, text.as_bytes())?; p }
    };
    Ok(json!({ "rel": rel(&path), "seen": self::seen(&path), "kept": kept }))
}
#[tauri::command(async)]
fn put_root(app: AppHandle, name: String, text: String) -> Res<()> { if !ROOTS.contains(&name.as_str()) { return Err("名字不对".into()); } write(&folder(&app)?.join(name), text.as_bytes()) }
/// 收进系统的废纸篓，还能找回来
#[tauri::command(async)]
fn bin(app: AppHandle, rel: String) -> Res<()> {
    let p = inside(&folder(&app)?, &rel)?; if !p.exists() { return Ok(()); }
    #[allow(unused_mut)] let mut t = trash::TrashContext::default();
    #[cfg(target_os = "macos")] { use trash::macos::{DeleteMethod, TrashContextExtMacos}; t.set_delete_method(DeleteMethod::NsFileManager); }
    t.delete(&p).map_err(say)
}
/// 每天第一次打开时留一份，留三十份
#[tauri::command(async)]
fn backup(app: AppHandle, day: String, text: String) -> Res<()> {
    if day.len() != 10 || !day.chars().all(|c| c.is_ascii_digit() || c == '-') { return Err("日子不对".into()); }
    let d = folder(&app)?.join("备份"); fs::create_dir_all(&d).map_err(say)?; let to = d.join(format!("当日备份 {day}.json")); if to.exists() { return Ok(()); } write(&to, text.as_bytes())?;
    let mut l: Vec<PathBuf> = fs::read_dir(&d).map_err(say)?.flatten().map(|e| e.path()).filter(|p| { let s = stem(p); s.starts_with("当日备份 ") && s.chars().count() == 15 }).collect(); l.sort();
    for p in &l[..l.len().saturating_sub(30)] { let _ = fs::remove_file(p); } Ok(())
}

fn open(p: &Path) -> Res<()> { let c = if cfg!(target_os = "macos") { "open" } else if cfg!(target_os = "windows") { "explorer" } else { "xdg-open" }; std::process::Command::new(c).arg(p).spawn().map(|_| ()).map_err(say) }
#[tauri::command(async)]
fn show_folder(app: AppHandle) -> Res<()> { open(&folder(&app)?) }

fn walk(d: &Path, out: &mut Vec<PathBuf>) -> Res<()> { for e in fs::read_dir(d).map_err(say)?.flatten() { let p = e.path(); let t = e.file_type().map_err(say)?; if t.is_dir() { walk(&p, out)? } else if t.is_file() { out.push(p) } } Ok(()) }
/// 换个地方放：抄过去，一个个对过，再改到新地方。旧的原样留着，不替人删
fn move_to(app: &AppHandle, to: PathBuf) -> Res<PathBuf> {
    let from = folder(app)?; let to = if to.file_name().is_some_and(|n| n == "当日") { to } else { to.join("当日") };
    if to.starts_with(&from) || from.starts_with(&to) { return Err("就是现在这个地方，或者在它里面，换一处吧。".into()); }
    if to.exists() && fs::read_dir(&to).map_err(say)?.flatten().any(|e| !e.file_name().to_string_lossy().starts_with('.')) {
        if !DIRS.iter().all(|d| to.join(d).is_dir()) { return Err("那里已经有一个叫「当日」的文件夹，装着别的东西。换一处吧。".into()); }
    }
    let mut l = vec![]; walk(&from, &mut l)?;
    for f in l {
        let r = f.strip_prefix(&from).map_err(say)?; let mut t = to.join(r); fs::create_dir_all(t.parent().unwrap_or(&to)).map_err(say)?; let b = fs::read(&f).map_err(say)?;
        if t.exists() { if fs::read(&t).map_err(say)? == b || r.components().count() == 1 && r.to_string_lossy() == ROOTS[0] { continue; } let e = f.extension().map(|e| e.to_string_lossy().into_owned()).unwrap_or_default(); t = free(t.parent().unwrap_or(&to), &format!("{} 另一份", stem(&f)), &e); }
        write(&t, &b)?; if fs::read(&t).map_err(say)? != b { return Err("有一个文件没抄好，还用原来的地方。".into()); }
    }
    write(&own(app)?.join("settings.json"), &serde_json::to_vec(&json!({ "folder": to })).map_err(say)?)?; Ok(to)
}
#[tauri::command]
async fn move_folder(app: AppHandle) -> Res<Option<PathBuf>> { let Some(p) = app.dialog().file().set_title("把「当日」文件夹放到哪里").blocking_pick_folder() else { return Ok(None) }; move_to(&app, p.into_path().map_err(say)?).map(Some) }

#[tauri::command]
async fn choose_place(app: AppHandle, state: State<'_, Chosen>, names: Vec<String>) -> Res<Option<String>> {
    let names: Vec<String> = names.iter().map(|n| safe(n)).collect(); if names.is_empty() { return Ok(None); }
    let list = if names.len() == 1 {
        let ext = names[0].rsplit('.').next().unwrap_or("").to_string();
        match app.dialog().file().set_file_name(&names[0]).add_filter(ext.to_uppercase(), &[ext.as_str()]).blocking_save_file() { Some(p) => vec![p.into_path().map_err(say)?], None => return Ok(None) }
    } else {
        let Some(dir) = app.dialog().file().set_title("这几张图放到哪里").blocking_pick_folder() else { return Ok(None) }; let dir = dir.into_path().map_err(say)?;
        names.iter().map(|n| { let (a, b) = n.rsplit_once('.').unwrap_or((n, "")); free(&dir, a, b) }).collect()
    };
    let first = list[0].file_name().map(|n| n.to_string_lossy().into_owned()); *state.0.lock().map_err(say)? = list; Ok(first)
}
#[tauri::command]
fn write_place(request: Request<'_>, state: State<'_, Chosen>) -> Res<()> {
    let InvokeBody::Raw(b) = request.body() else { return Err("没有东西可存".into()) };
    let i: usize = request.headers().get("x-place").and_then(|v| v.to_str().ok()).and_then(|v| v.parse().ok()).ok_or("还没选地方")?;
    fs::write(state.0.lock().map_err(say)?.get(i).ok_or("还没选地方")?, b).map_err(say)
}
#[tauri::command]
fn copy_picture(app: AppHandle, request: Request<'_>) -> Res<()> { let InvokeBody::Raw(b) = request.body() else { return Err("没有图片".into()) }; app.clipboard().write_image(&tauri::image::Image::from_bytes(b).map_err(say)?).map_err(say) }
#[tauri::command]
fn bye(app: AppHandle) { app.exit(0) }

/// 关之前先请页面把没写完的存下；三秒还没回话就直接关
fn leave(app: &AppHandle) { let _ = app.emit("closing", ()); let h = app.clone(); std::thread::spawn(move || { std::thread::sleep(Duration::from_secs(3)); h.exit(0) }); }

#[cfg(target_os = "macos")]
fn menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem as P, Submenu};
    let i = |id: &str, t: &str, k: Option<&str>| MenuItem::with_id(app, id, t, true, k); let line = || P::separator(app);
    let about = AboutMetadata { name: Some("当日".into()), version: Some(env!("CARGO_PKG_VERSION").into()), comments: Some("一张自己的书桌".into()), ..Default::default() };
    Menu::with_items(app, &[
        &Submenu::with_items(app, "当日", true, &[&P::about(app, Some("关于当日"), Some(about))?, &line()?, &i("set", "设置…", Some("CmdOrCtrl+,"))?, &line()?, &P::hide(app, Some("隐藏当日"))?, &P::hide_others(app, Some("隐藏其他"))?, &line()?, &i("quit", "退出当日", Some("CmdOrCtrl+Q"))?])?,
        &Submenu::with_items(app, "文件", true, &[&i("note", "写张纸条", Some("CmdOrCtrl+N"))?, &i("diary", "写日记", Some("CmdOrCtrl+D"))?, &i("letter", "写封信", Some("CmdOrCtrl+L"))?, &line()?, &i("find", "查阅", Some("CmdOrCtrl+F"))?, &line()?, &i("folder", "打开存稿的文件夹", None)?, &i("keep", "导出…", Some("CmdOrCtrl+E"))?])?,
        &Submenu::with_items(app, "编辑", true, &[&P::undo(app, Some("撤销"))?, &P::redo(app, Some("重做"))?, &line()?, &P::cut(app, Some("剪切"))?, &P::copy(app, Some("复制"))?, &P::paste(app, Some("粘贴"))?, &P::select_all(app, Some("全选"))?])?,
        &Submenu::with_items(app, "窗口", true, &[&P::minimize(app, Some("最小化"))?, &P::maximize(app, Some("缩放"))?, &P::fullscreen(app, Some("全屏"))?])?,
    ])
}

#[cfg(feature = "smoke")]
#[tauri::command]
fn smoke_write(request: Request<'_>) -> Res<()> {
    let name = request.headers().get("x-name").and_then(|v| v.to_str().ok()).ok_or("name")?; let InvokeBody::Raw(b) = request.body() else { return Err("body".into()) };
    fs::write(PathBuf::from(std::env::var("DR_SMOKE").map_err(say)?).join(safe(name)), b).map_err(say)
}

pub fn run() {
    #[allow(unused_mut)]
    let mut b = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| { if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.set_focus(); } }))
        .plugin(tauri_plugin_dialog::init()).plugin(tauri_plugin_clipboard_manager::init()).manage(Chosen::default())
        .on_window_event(|w, e| if let WindowEvent::CloseRequested { api, .. } = e { api.prevent_close(); leave(w.app_handle()); });
    #[cfg(target_os = "macos")]
    { b = b.menu(menu).on_menu_event(|app, e| match e.id().as_ref() { "quit" => leave(app), "folder" => { let _ = folder(app).and_then(|d| open(&d)); } id => { let _ = app.emit("menu", id); } }); }
    #[cfg(not(feature = "smoke"))]
    let b = b.invoke_handler(tauri::generate_handler![desk, put_one, put_root, bin, backup, show_folder, move_folder, choose_place, write_place, copy_picture, bye]);
    #[cfg(feature = "smoke")]
    let b = b.invoke_handler(tauri::generate_handler![desk, put_one, put_root, bin, backup, show_folder, move_folder, choose_place, write_place, copy_picture, bye, smoke_write])
        .on_page_load(|w, p| if matches!(p.event(), tauri::webview::PageLoadEvent::Finished) { let _ = w.eval(include_str!("../smoke.js")); });
    b.run(tauri::generate_context!()).expect("当日打不开");
}
