extends Node
## Online presence: everyone in the same room code sees each other move.
##
## How it works, and why: a real peer-to-peer link (WebRTC) needs a
## signalling server just to let two players find each other, and Godot's
## native WebRTC is not available on every build. So this uses a free,
## public MQTT broker (broker.emqx.io, no account, no payment) as a relay:
## the room code is the topic, and each player publishes their position ten
## times a second. Nothing of ours runs on a server, nothing costs money.
##
## Single player is untouched: if the broker is down or the network is off,
## the game plays exactly as before.

signal status(text: String)
signal peer_joined(id: String)
signal peer_left(id: String)

const BROKERS := ["wss://broker.hivemq.com:8884/mqtt", "ws://broker.hivemq.com:8000/mqtt", "wss://broker.emqx.io:8084/mqtt"]
const TOPIC_ROOT := "byc-godot-v1"
const SEND_HZ := 10.0
const PEER_TIMEOUT := 3.0

var connected := false
var room := ""
var my_id := ""
var peers := {}                # id -> {p: Vector3, ry: float, flash: bool, lv: int, t: float}
var state_provider: Callable  # returns Dictionary {p, ry, flash, lv}

var _ws: WebSocketPeer
var _broker_i := 0
var _phase := "idle"          # idle | connecting | waiting | ready
var _send_t := 0.0
var _ping_t := 0.0
var _retry_t := 0.0
var _packet_id := 1

func _ready() -> void:
	if _phase == "idle":
		set_process(false)
	my_id = "p" + str(randi() % 100000)

func join(room_code: String) -> void:
	room = room_code.to_upper().strip_edges()
	if room == "":
		status.emit("Room code is empty.")
		return
	_close()
	_broker_i = 0
	_connect()

func leave() -> void:
	_close()
	peers.clear()
	status.emit("Offline")

func is_online() -> bool:
	return _phase == "ready"

func _close() -> void:
	if _ws != null:
		_ws.close()
	_ws = null
	connected = false
	_phase = "idle"
	set_process(false)

func _connect() -> void:
	_ws = WebSocketPeer.new()
	_ws.supported_protocols = PackedStringArray(["mqtt"])
	var url: String = BROKERS[_broker_i]
	var err := _ws.connect_to_url(url)
	if err != OK:
		_retry()
		return
	_phase = "connecting"
	_retry_t = 0.0
	status.emit("Connecting to %s ..." % url)
	set_process(true)

func _retry() -> void:
	_broker_i += 1
	if _broker_i >= BROKERS.size():
		_broker_i = 0
		_phase = "idle"
		set_process(false)
		status.emit("Could not reach the online broker. Playing offline.")
		return
	_connect()

func _process(delta: float) -> void:
	if _ws == null:
		return
	_ws.poll()
	var st := _ws.get_ready_state()
	if OS.is_debug_build() and Engine.get_process_frames() % 60 == 0:
		print("[netdbg] phase=", _phase, " ws_state=", st, " code=", _ws.get_close_code())
	if st == WebSocketPeer.STATE_OPEN:
		if _phase == "connecting":
			_send_connect()
			_phase = "waiting"
		while _ws.get_available_packet_count() > 0:
			_read_packet(_ws.get_packet())
	elif st == WebSocketPeer.STATE_CLOSED:
		if _phase != "idle":
			_retry()
			return

	if _phase != "ready":
		return
	_ping_t += delta
	if _ping_t > 25.0:
		_ping_t = 0.0
		_ws.send(_packet(0xC0, PackedByteArray()), WebSocketPeer.WRITE_MODE_BINARY)
	_send_t += delta
	if _send_t >= 1.0 / SEND_HZ:
		_send_t = 0.0
		_publish_state()
	_expire_peers()

# ------------------------------------------------------------- packets ----

func _varint(n: int) -> PackedByteArray:
	var out := PackedByteArray()
	while true:
		var b := n % 128
		n = n / 128
		if n > 0:
			b = b | 0x80
		out.append(b)
		if n == 0:
			break
	return out

func _utf(s: String) -> PackedByteArray:
	var body := s.to_utf8_buffer()
	var out := PackedByteArray()
	out.append((body.size() >> 8) & 0xFF)
	out.append(body.size() & 0xFF)
	out.append_array(body)
	return out

func _packet(header: int, body: PackedByteArray) -> PackedByteArray:
	var out := PackedByteArray()
	out.append(header)
	out.append_array(_varint(body.size()))
	out.append_array(body)
	return out

func _send_connect() -> void:
	var body := PackedByteArray()
	body.append_array(_utf("MQTT"))
	body.append(4)          # protocol level 3.1.1
	body.append(0x02)       # clean session
	body.append(0)
	body.append(60)         # keepalive seconds
	body.append_array(_utf("byc-" + my_id + "-" + room))
	_ws.send(_packet(0x10, body), WebSocketPeer.WRITE_MODE_BINARY)

func _send_subscribe() -> void:
	var body := PackedByteArray()
	body.append((_packet_id >> 8) & 0xFF)
	body.append(_packet_id & 0xFF)
	_packet_id += 1
	body.append_array(_utf(_topic()))
	body.append(0)          # qos 0
	_ws.send(_packet(0x82, body), WebSocketPeer.WRITE_MODE_BINARY)

func _topic() -> String:
	return "%s/%s/state" % [TOPIC_ROOT, room]

func _publish_state() -> void:
	if not state_provider.is_valid():
		return
	var s: Dictionary = state_provider.call()
	var payload := JSON.stringify({
		"id": my_id,
		"p": [s.get("p", Vector3.ZERO).x, s.get("p", Vector3.ZERO).y, s.get("p", Vector3.ZERO).z],
		"ry": s.get("ry", 0.0),
		"f": s.get("flash", true),
		"lv": s.get("lv", 1),
	})
	var body := PackedByteArray()
	body.append_array(_utf(_topic()))
	body.append_array(payload.to_utf8_buffer())
	_ws.send(_packet(0x30, body), WebSocketPeer.WRITE_MODE_BINARY)

func _read_packet(data: PackedByteArray) -> void:
	if data.size() < 2:
		return
	var header := data[0]
	var kind := header & 0xF0
	# decode remaining length
	var i := 1
	var mult := 1
	var rem := 0
	while i < data.size():
		var b := data[i]
		rem += (b & 0x7F) * mult
		mult *= 128
		i += 1
		if (b & 0x80) == 0:
			break
	match kind:
		0x20:   # CONNACK
			if i + 1 < data.size() and data[i + 1] == 0:
				connected = true
				status.emit("Online in room %s" % room)
				_send_subscribe()
				_phase = "ready"
			else:
				status.emit("The broker refused the connection.")
				_retry()
		0x30:   # PUBLISH
			var tlen := (data[i] << 8) | data[i + 1]
			var tstart := i + 2
			var payload_start := tstart + tlen
			if payload_start > data.size():
				return
			var payload := data.slice(payload_start).get_string_from_utf8()
			_on_message(payload)
		0xD0:   # PINGRESP
			pass
		0x90:   # SUBACK
			pass

func _on_message(text: String) -> void:
	var d = JSON.parse_string(text)
	if typeof(d) != TYPE_DICTIONARY:
		return
	var id := str(d.get("id", ""))
	if id == "" or id == my_id:
		return
	var arr = d.get("p", [0, 0, 0])
	var pos := Vector3(float(arr[0]), float(arr[1]), float(arr[2]))
	var is_new := not peers.has(id)
	peers[id] = {
		"p": pos,
		"ry": float(d.get("ry", 0.0)),
		"flash": bool(d.get("f", true)),
		"lv": int(d.get("lv", 1)),
		"t": Time.get_ticks_msec() / 1000.0,
	}
	if is_new:
		peer_joined.emit(id)

func _expire_peers() -> void:
	var now := Time.get_ticks_msec() / 1000.0
	var gone: Array = []
	for id in peers.keys():
		if now - float(peers[id]["t"]) > PEER_TIMEOUT:
			gone.append(id)
	for id in gone:
		peers.erase(id)
		peer_left.emit(id)
