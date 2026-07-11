import socket

from run import get_available_port


def test_get_available_port_returns_requested_port_when_free():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]

    assert get_available_port(port, host="127.0.0.1") == port


def test_get_available_port_falls_back_when_port_is_busy():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        blocked_port = sock.getsockname()[1]
        sock.listen(1)

        selected_port = get_available_port(blocked_port, host="127.0.0.1")

    assert selected_port != blocked_port
