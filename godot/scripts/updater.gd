extends Node
## Free self-updater over GitHub Releases.
##
## No server of our own, no paid plan: the release list is a public GitHub
## API call, and the installer is a small .bat file that waits for the game
## to close before it swaps files. A running .exe on Windows cannot replace
## itself, which is the whole reason the .bat exists.

signal status(text: String)
signal update_found(version: String, url: String, notes: String)
signal up_to_date()
signal failed(reason: String)

const REPO := "mint1man67-oss/backrooms-yellow-corp"
const API := "https://api.github.com/repos/%s/releases/latest" % REPO

var current_version := "0.1.0"
var checking := false

var _http: HTTPRequest
var _download: HTTPRequest
var _release_json := {}
var _asset_url := ""
var _asset_name := ""

func _ready() -> void:
	_http = HTTPRequest.new()
	_http.timeout = 15.0
	add_child(_http)
	_http.request_completed.connect(_on_release_response)
	_download = HTTPRequest.new()
	_download.timeout = 600.0
	add_child(_download)
	_download.request_completed.connect(_on_download_response)

func check_latest() -> void:
	if checking:
		return
	checking = true
	status.emit("Checking for updates...")
	var headers := PackedStringArray([
		"Accept: application/vnd.github+json",
		"User-Agent: BackroomsYellowCorp",
	])
	var err := _http.request(API, headers, HTTPClient.METHOD_GET)
	if err != OK:
		checking = false
		failed.emit("Could not start the update check (error %d)." % err)

func _on_release_response(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	checking = false
	if result != HTTPRequest.RESULT_SUCCESS:
		failed.emit("No connection to GitHub.")
		return
	if code == 404:
		failed.emit("No releases published yet.")
		return
	if code != 200:
		failed.emit("GitHub answered with code %d." % code)
		return
	var data = JSON.parse_string(body.get_string_from_utf8())
	if typeof(data) != TYPE_DICTIONARY:
		failed.emit("Could not read the release list.")
		return
	_release_json = data
	var tag: String = str(data.get("tag_name", "")).strip_edges()
	var remote := tag.trim_prefix("v")
	var notes: String = str(data.get("body", ""))
	# pick the first asset that is a Windows build
	_asset_url = ""
	_asset_name = ""
	for a in data.get("assets", []):
		var name: String = str(a.get("name", ""))
		if name.to_lower().ends_with(".zip") or name.to_lower().ends_with(".exe"):
			_asset_url = str(a.get("browser_download_url", ""))
			_asset_name = name
			break
	if remote == "" :
		failed.emit("The newest release has no version tag.")
		return
	if _is_newer(remote, current_version):
		if _asset_url == "":
			failed.emit("Version %s exists but has no Windows file attached." % remote)
			return
		update_found.emit(remote, _asset_url, notes)
	else:
		up_to_date.emit()

## "0.2.1" vs "0.1.9" without pulling in any extra library.
func _is_newer(remote: String, local: String) -> bool:
	var a := remote.split(".")
	var b := local.split(".")
	for i in range(max(a.size(), b.size())):
		var x := int(a[i]) if i < a.size() else 0
		var y := int(b[i]) if i < b.size() else 0
		if x > y:
			return true
		if x < y:
			return false
	return false

## Download the new build next to the running exe, then hand over to the .bat.
func download_and_install(url: String, version: String) -> void:
	status.emit("Downloading %s..." % version)
	var err := _download.request(url, PackedStringArray(["User-Agent: BackroomsYellowCorp"]))
	if err != OK:
		failed.emit("Could not start the download (error %d)." % err)

func _on_download_response(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or code != 200:
		failed.emit("The download failed (code %d)." % code)
		return
	var dir := OS.get_executable_path().get_base_dir()
	var suffix := ".zip" if _asset_name.to_lower().ends_with(".zip") else ".exe"
	var payload := dir.path_join("update_download" + suffix)
	var f := FileAccess.open(payload, FileAccess.WRITE)
	if f == null:
		failed.emit("Cannot write next to the game (read-only folder?).")
		return
	f.store_buffer(body)
	f.close()
	status.emit("Installing...")
	var bat := _write_installer(dir, payload, suffix)
	if bat == "":
		failed.emit("Could not write the installer script.")
		return
	# hand over: the .bat waits for this process to exit, then swaps files
	OS.create_process("cmd.exe", ["/c", bat])
	get_tree().quit()

func _write_installer(dir: String, payload: String, suffix: String) -> String:
	var exe_name := OS.get_executable_path().get_file()
	var bat_path := dir.path_join("update.bat")
	var lines := PackedStringArray()
	lines.append("@echo off")
	lines.append("setlocal")
	lines.append("title Backrooms update")
	lines.append("echo Waiting for the game to close...")
	lines.append(":wait")
	lines.append("tasklist /FI \"IMAGENAME eq %s\" | find /I \"%s\" >nul" % [exe_name, exe_name])
	lines.append("if not errorlevel 1 (")
	lines.append("  timeout /t 2 /nobreak >nul")
	lines.append("  goto wait")
	lines.append(")")
	lines.append("echo Backing up the old build...")
	lines.append("if exist \"%s\" del \"%s.old\"" % [exe_name, exe_name])
	lines.append("move /Y \"%s\" \"%s.old\"" % [exe_name, exe_name])
	if suffix == ".zip":
		lines.append("echo Unpacking...")
		lines.append("powershell -NoProfile -Command \"Expand-Archive -LiteralPath '%s' -DestinationPath '.' -Force\"" % payload.get_file())
	else:
		lines.append("copy /Y \"%s\" \"%s\"" % [payload.get_file(), exe_name])
	lines.append("del \"%s\"" % payload.get_file())
	lines.append("echo Starting the new version...")
	lines.append("start \"\" \"%s\"" % exe_name)
	lines.append("del \"%~f0\"")
	var f := FileAccess.open(bat_path, FileAccess.WRITE)
	if f == null:
		return ""
	f.store_string("\r\n".join(lines) + "\r\n")
	f.close()
	return bat_path
