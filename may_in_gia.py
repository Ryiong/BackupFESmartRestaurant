import socket, datetime

srv = socket.socket()
srv.bind(("127.0.0.1", 9100))
srv.listen()
srv.settimeout(1)
print("Máy in giả đang chờ ở 127.0.0.1:9100 (Ctrl+C để dừng)")

while True:
    try:
        conn, _ = srv.accept()
    except socket.timeout:
        continue
    conn.settimeout(3)
    data = b""
    try:
        while chunk := conn.recv(4096):
            data += chunk
    except OSError:
        pass
    conn.close()
    name = f"in_{datetime.datetime.now():%H%M%S_%f}.bin"
    with open(name, "wb") as f:
        f.write(data)
    text = data.decode("utf-8", errors="replace")
    print(f"\n=== Nhận {len(data)} byte, lưu vào {name} ===")
    print("".join(c if c.isprintable() or c == "\n" else " " for c in text))