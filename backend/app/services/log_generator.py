import random
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.models.log_entry import LogEntry


def generate_logs(db: Session, count: int = 10000) -> int:
    """
    Generate simulated network log data.

    Args:
        db: SQLAlchemy database session
        count: Number of log entries to generate (default: 10000)

    Returns:
        Number of generated log entries
    """
    # Calculate distribution
    normal_count = int(count * 0.85)
    attack_count = int(count * 0.10)
    anomaly_count = count - normal_count - attack_count

    # Divide attack types evenly
    attack_types_count = {
        'brute_force': attack_count // 4,
        'port_scan': attack_count // 4,
        'ddos': attack_count // 4,
        'exfiltration': attack_count - (3 * (attack_count // 4))  # Remainder
    }

    logs = []
    batch_size = 1000

    # Generate normal traffic
    for _ in range(normal_count):
        logs.append(_generate_normal_log())
        if len(logs) >= batch_size:
            db.add_all(logs)
            db.commit()
            logs = []

    # Generate attack patterns
    for attack_type, type_count in attack_types_count.items():
        for _ in range(type_count):
            logs.append(_generate_attack_log(attack_type))
            if len(logs) >= batch_size:
                db.add_all(logs)
                db.commit()
                logs = []

    # Generate anomalies
    for _ in range(anomaly_count):
        logs.append(_generate_anomaly_log())
        if len(logs) >= batch_size:
            db.add_all(logs)
            db.commit()
            logs = []

    # Commit remaining logs
    if logs:
        db.add_all(logs)
        db.commit()

    return count


def _generate_normal_log() -> LogEntry:
    """Generate a normal traffic log entry."""
    timestamp = _random_timestamp()

    return LogEntry(
        timestamp=timestamp,
        src_ip=_random_private_ip(),
        dst_ip=_random_private_ip(),
        src_port=random.randint(1024, 65535),
        dst_port=random.choice([80, 443, 22, 53, 8080, 3306, 5432]),
        protocol=random.choices(
            ['TCP', 'UDP', 'ICMP', 'HTTP'],
            weights=[60, 25, 10, 5]
        )[0],
        bytes_sent=random.randint(100, 50000),
        bytes_received=random.randint(100, 50000),
        packets=random.randint(1, 100),
        duration=round(random.uniform(0.01, 30.0), 2),
        action=random.choices(['allow', 'deny'], weights=[95, 5])[0],
        severity='low',
        is_anomaly=False,
        attack_type=None
    )


def _generate_attack_log(attack_type: str) -> LogEntry:
    """Generate an attack pattern log entry."""
    timestamp = _random_timestamp()

    if attack_type == 'brute_force':
        return LogEntry(
            timestamp=timestamp,
            src_ip=_random_private_ip(),
            dst_ip=_random_private_ip(),
            src_port=random.randint(40000, 65535),
            dst_port=random.choice([22, 3389]),
            protocol='TCP',
            bytes_sent=random.randint(50, 500),
            bytes_received=random.randint(50, 500),
            packets=random.randint(50, 200),
            duration=round(random.uniform(0.1, 5.0), 2),
            action=random.choices(['allow', 'deny'], weights=[30, 70])[0],
            severity='high',
            is_anomaly=False,
            attack_type='brute_force'
        )

    elif attack_type == 'port_scan':
        return LogEntry(
            timestamp=timestamp,
            src_ip=_random_private_ip(),
            dst_ip=_random_private_ip(),
            src_port=random.randint(40000, 65535),
            dst_port=random.randint(1, 1024),
            protocol='TCP',
            bytes_sent=random.randint(40, 200),
            bytes_received=random.randint(40, 200),
            packets=random.randint(1, 5),
            duration=round(random.uniform(0.01, 0.5), 2),
            action='allow',
            severity='medium',
            is_anomaly=False,
            attack_type='port_scan'
        )

    elif attack_type == 'ddos':
        return LogEntry(
            timestamp=timestamp,
            src_ip=_random_public_ip(),
            dst_ip=_random_private_ip(),
            src_port=random.randint(1024, 65535),
            dst_port=random.choice([80, 443]),
            protocol=random.choice(['TCP', 'UDP']),
            bytes_sent=random.randint(10000, 100000),
            bytes_received=random.randint(100, 1000),
            packets=random.randint(100, 1000),
            duration=round(random.uniform(0.1, 2.0), 2),
            action='allow',
            severity='critical',
            is_anomaly=False,
            attack_type='ddos'
        )

    elif attack_type == 'exfiltration':
        return LogEntry(
            timestamp=timestamp,
            src_ip=_random_private_ip(),
            dst_ip=_random_public_ip(),
            src_port=random.randint(40000, 65535),
            dst_port=random.choice([443, 8080, 9000]),
            protocol='TCP',
            bytes_sent=random.randint(500000, 5000000),
            bytes_received=random.randint(100, 10000),
            packets=random.randint(1000, 10000),
            duration=round(random.uniform(30.0, 300.0), 2),
            action='allow',
            severity='high',
            is_anomaly=False,
            attack_type='exfiltration'
        )

    return _generate_normal_log()  # Fallback


def _generate_anomaly_log() -> LogEntry:
    """Generate an anomaly log entry with unusual characteristics."""
    timestamp = _random_timestamp()

    # Random unusual characteristics
    anomaly_types = [
        'high_bytes',
        'long_duration',
        'unusual_port',
        'odd_hour',
        'mixed_unusual'
    ]

    anomaly = random.choice(anomaly_types)

    if anomaly == 'high_bytes':
        bytes_sent = random.randint(1000000, 10000000)
        bytes_received = random.randint(1000000, 10000000)
        packets = random.randint(5000, 50000)
        duration = round(random.uniform(10.0, 100.0), 2)
    elif anomaly == 'long_duration':
        bytes_sent = random.randint(10000, 100000)
        bytes_received = random.randint(10000, 100000)
        packets = random.randint(100, 1000)
        duration = round(random.uniform(300.0, 3600.0), 2)
    elif anomaly == 'unusual_port':
        bytes_sent = random.randint(1000, 10000)
        bytes_received = random.randint(1000, 10000)
        packets = random.randint(10, 100)
        duration = round(random.uniform(1.0, 10.0), 2)
    else:
        bytes_sent = random.randint(100000, 1000000)
        bytes_received = random.randint(100000, 1000000)
        packets = random.randint(1000, 10000)
        duration = round(random.uniform(50.0, 500.0), 2)

    # Odd hour traffic (2-5 AM)
    if anomaly == 'odd_hour' or random.random() < 0.3:
        hour = random.randint(2, 5)
        timestamp = timestamp.replace(hour=hour)

    return LogEntry(
        timestamp=timestamp,
        src_ip=_random_private_ip() if random.random() < 0.5 else _random_public_ip(),
        dst_ip=_random_private_ip() if random.random() < 0.5 else _random_public_ip(),
        src_port=random.randint(1024, 65535),
        dst_port=random.randint(40000, 65535) if anomaly == 'unusual_port' else random.randint(1, 10000),
        protocol=random.choice(['TCP', 'UDP', 'ICMP', 'HTTP']),
        bytes_sent=bytes_sent,
        bytes_received=bytes_received,
        packets=packets,
        duration=duration,
        action=random.choice(['allow', 'deny']),
        severity=random.choice(['medium', 'high']),
        is_anomaly=True,
        attack_type=None
    )


def _random_private_ip() -> str:
    """Generate a random private IP address."""
    ip_ranges = [
        lambda: f"10.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(1, 254)}",
        lambda: f"192.168.{random.randint(0, 255)}.{random.randint(1, 254)}",
        lambda: f"172.{random.randint(16, 31)}.{random.randint(0, 255)}.{random.randint(1, 254)}"
    ]
    return random.choice(ip_ranges)()


def _random_public_ip() -> str:
    """Generate a random public IP address."""
    # Avoid private IP ranges
    while True:
        first = random.randint(1, 223)
        if first == 10 or first == 127 or (first == 172 and random.randint(16, 31) == random.randint(16, 31)):
            continue
        if first == 192 and random.randint(168, 168) == 168:
            continue
        return f"{first}.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(1, 254)}"


def _random_timestamp() -> datetime:
    """Generate a random timestamp within the last 7 days."""
    now = datetime.now()
    days_ago = random.uniform(0, 7)
    return now - timedelta(days=days_ago)


# ============================================================================
# Session-based Traffic Generator
# ============================================================================

# IP Pools for session templates
INTERNAL_IPS = [f"192.168.1.{i}" for i in range(10, 30)]  # 20개
EXTERNAL_IPS = [f"203.0.113.{i}" for i in range(1, 11)]    # 10개
ATTACKER_IPS = [f"198.51.100.{i}" for i in range(1, 6)]    # 5개
SERVER_IPS = ["192.168.1.100", "192.168.1.101", "192.168.1.102"]  # 내부 서버


def generate_session_traffic(db: Session, session_count: int = 200) -> dict:
    """
    Generate session-based traffic data with realistic 5-tuple grouping.

    Creates session templates with fixed 5-tuples, then generates multiple logs
    per session to enable proper session state transitions (NEW → ESTABLISHED).

    Args:
        db: SQLAlchemy database session
        session_count: Number of session templates to generate (default: 200)

    Returns:
        dict: {"logs_created": int, "session_templates": int}
    """
    # Session type distribution
    distributions = {
        'web_browsing': int(session_count * 0.40),      # 40%
        'ssh_rdp': int(session_count * 0.15),           # 15%
        'dns': int(session_count * 0.10),                # 10%
        'brute_force': int(session_count * 0.10),       # 10%
        'port_scan': int(session_count * 0.08),          # 8%
        'ddos': int(session_count * 0.07),               # 7%
        'exfiltration': int(session_count * 0.05),      # 5%
        'anomaly': int(session_count * 0.05)            # 5%
    }

    # Adjust for rounding
    total_distributed = sum(distributions.values())
    distributions['web_browsing'] += (session_count - total_distributed)

    logs = []
    total_logs_created = 0
    batch_size = 1000

    # Generate each session type
    for session_type, count in distributions.items():
        for _ in range(count):
            session_logs = _generate_session_logs(session_type)
            logs.extend(session_logs)

            # Batch insert
            if len(logs) >= batch_size:
                db.add_all(logs)
                db.commit()
                total_logs_created += len(logs)
                logs = []

    # Commit remaining logs
    if logs:
        db.add_all(logs)
        db.commit()
        total_logs_created += len(logs)

    return {
        "logs_created": total_logs_created,
        "session_templates": session_count
    }


def _generate_session_logs(session_type: str) -> list:
    """
    Generate multiple log entries for a single session with consistent 5-tuple.

    Args:
        session_type: Type of session to generate

    Returns:
        list: List of LogEntry objects for this session
    """
    if session_type == 'web_browsing':
        return _generate_web_session()
    elif session_type == 'ssh_rdp':
        return _generate_ssh_rdp_session()
    elif session_type == 'dns':
        return _generate_dns_session()
    elif session_type == 'brute_force':
        return _generate_brute_force_session()
    elif session_type == 'port_scan':
        return _generate_port_scan_session()
    elif session_type == 'ddos':
        return _generate_ddos_session()
    elif session_type == 'exfiltration':
        return _generate_exfiltration_session()
    elif session_type == 'anomaly':
        return _generate_anomaly_session()
    else:
        return _generate_web_session()  # Fallback


def _generate_web_session() -> list:
    """Generate normal web browsing session (HTTP/HTTPS)."""
    # Fixed 5-tuple for this session
    src_ip = random.choice(INTERNAL_IPS)
    dst_ip = random.choice(EXTERNAL_IPS)
    src_port = random.randint(40000, 65535)
    dst_port = random.choice([80, 443])
    protocol = random.choice(['TCP', 'HTTP'])

    # Session parameters
    log_count = random.randint(5, 30)
    base_time = _random_timestamp()

    logs = []
    for i in range(log_count):
        timestamp = base_time + timedelta(seconds=random.uniform(0.1, 10.0) * i)

        # First log might have SYN flag
        flags = None
        if i == 0 and protocol == 'TCP':
            flags = "SYN"
        elif i == log_count - 1 and protocol == 'TCP':
            flags = "FIN"
        elif i > 0 and protocol == 'TCP':
            flags = "ACK"

        logs.append(LogEntry(
            timestamp=timestamp,
            src_ip=src_ip,
            dst_ip=dst_ip,
            src_port=src_port,
            dst_port=dst_port,
            protocol=protocol,
            bytes_sent=random.randint(500, 5000),
            bytes_received=random.randint(1000, 10000),
            packets=random.randint(5, 50),
            duration=round(random.uniform(0.1, 5.0), 2),
            action='allow',
            severity='low',
            is_anomaly=False,
            attack_type=None,
            flags=flags,
            risk_score=round(random.uniform(0, 2), 2)
        ))

    return logs


def _generate_ssh_rdp_session() -> list:
    """Generate SSH/RDP session with sustained connection."""
    src_ip = random.choice(INTERNAL_IPS)
    dst_ip = random.choice(SERVER_IPS)
    src_port = random.randint(40000, 65535)
    dst_port = random.choice([22, 3389])
    protocol = 'TCP'

    log_count = random.randint(10, 50)
    base_time = _random_timestamp()

    logs = []
    for i in range(log_count):
        timestamp = base_time + timedelta(seconds=random.uniform(1.0, 30.0) * i)

        flags = None
        if i == 0:
            flags = "SYN"
        elif i == log_count - 1:
            flags = "FIN"
        else:
            flags = "ACK"

        logs.append(LogEntry(
            timestamp=timestamp,
            src_ip=src_ip,
            dst_ip=dst_ip,
            src_port=src_port,
            dst_port=dst_port,
            protocol=protocol,
            bytes_sent=random.randint(100, 1000),
            bytes_received=random.randint(100, 1000),
            packets=random.randint(1, 10),
            duration=round(random.uniform(1.0, 10.0), 2),
            action='allow',
            severity='low',
            is_anomaly=False,
            attack_type=None,
            flags=flags,
            risk_score=round(random.uniform(0, 1), 2)
        ))

    return logs


def _generate_dns_session() -> list:
    """Generate DNS query session (short-lived)."""
    src_ip = random.choice(INTERNAL_IPS)
    dst_ip = random.choice(EXTERNAL_IPS)
    src_port = random.randint(50000, 65535)
    dst_port = 53
    protocol = 'UDP'

    log_count = random.randint(2, 5)
    base_time = _random_timestamp()

    logs = []
    for i in range(log_count):
        timestamp = base_time + timedelta(seconds=random.uniform(0.01, 0.5) * i)

        logs.append(LogEntry(
            timestamp=timestamp,
            src_ip=src_ip,
            dst_ip=dst_ip,
            src_port=src_port,
            dst_port=dst_port,
            protocol=protocol,
            bytes_sent=random.randint(50, 200),
            bytes_received=random.randint(100, 500),
            packets=random.randint(1, 3),
            duration=round(random.uniform(0.01, 0.1), 2),
            action='allow',
            severity='low',
            is_anomaly=False,
            attack_type=None,
            flags=None,
            risk_score=0.0
        ))

    return logs


def _generate_brute_force_session() -> list:
    """Generate brute force attack session."""
    src_ip = random.choice(ATTACKER_IPS)
    dst_ip = random.choice(SERVER_IPS)
    src_port = random.randint(40000, 65535)
    dst_port = random.choice([22, 3389])
    protocol = 'TCP'

    log_count = random.randint(20, 100)
    base_time = _random_timestamp()

    logs = []
    for i in range(log_count):
        timestamp = base_time + timedelta(seconds=random.uniform(0.1, 2.0) * i)

        # Most connections denied, some RST flags
        action = random.choices(['allow', 'deny'], weights=[30, 70])[0]
        flags = "RST" if action == 'deny' else "ACK"

        logs.append(LogEntry(
            timestamp=timestamp,
            src_ip=src_ip,
            dst_ip=dst_ip,
            src_port=src_port,
            dst_port=dst_port,
            protocol=protocol,
            bytes_sent=random.randint(50, 200),
            bytes_received=random.randint(50, 200),
            packets=random.randint(1, 5),
            duration=round(random.uniform(0.1, 1.0), 2),
            action=action,
            severity='high',
            is_anomaly=False,
            attack_type='brute_force',
            flags=flags,
            risk_score=round(random.uniform(6, 10), 2)
        ))

    return logs


def _generate_port_scan_session() -> list:
    """Generate port scan attack (multiple ports, same src/dst)."""
    src_ip = random.choice(ATTACKER_IPS)
    dst_ip = random.choice(SERVER_IPS)
    src_port = random.randint(40000, 65535)
    protocol = 'TCP'

    # Scan multiple ports
    target_ports = random.sample(range(1, 1024), k=random.randint(10, 50))

    logs = []
    base_time = _random_timestamp()

    for i, dst_port in enumerate(target_ports):
        timestamp = base_time + timedelta(seconds=random.uniform(0.01, 0.2) * i)

        # Each port gets 1-2 logs
        for _ in range(random.randint(1, 2)):
            logs.append(LogEntry(
                timestamp=timestamp,
                src_ip=src_ip,
                dst_ip=dst_ip,
                src_port=src_port,
                dst_port=dst_port,
                protocol=protocol,
                bytes_sent=random.randint(40, 100),
                bytes_received=random.randint(40, 100),
                packets=random.randint(1, 2),
                duration=round(random.uniform(0.01, 0.1), 2),
                action='allow',
                severity='medium',
                is_anomaly=False,
                attack_type='port_scan',
                flags="SYN",
                risk_score=round(random.uniform(4, 7), 2)
            ))

    return logs


def _generate_ddos_session() -> list:
    """Generate DDoS attack session (multiple sources to same target)."""
    # Multiple attackers to same target
    src_ips = random.sample(ATTACKER_IPS + EXTERNAL_IPS, k=min(5, len(ATTACKER_IPS) + len(EXTERNAL_IPS)))
    dst_ip = random.choice(SERVER_IPS)
    dst_port = random.choice([80, 443])
    protocol = random.choice(['TCP', 'UDP'])

    logs = []
    base_time = _random_timestamp()

    # Each source IP contributes to DDoS
    for src_ip in src_ips:
        src_port = random.randint(1024, 65535)
        log_count = random.randint(30, 100)

        for i in range(log_count):
            timestamp = base_time + timedelta(seconds=random.uniform(0.01, 0.5) * i)

            logs.append(LogEntry(
                timestamp=timestamp,
                src_ip=src_ip,
                dst_ip=dst_ip,
                src_port=src_port,
                dst_port=dst_port,
                protocol=protocol,
                bytes_sent=random.randint(10000, 50000),
                bytes_received=random.randint(100, 1000),
                packets=random.randint(50, 200),
                duration=round(random.uniform(0.1, 1.0), 2),
                action='allow',
                severity='critical',
                is_anomaly=False,
                attack_type='ddos',
                flags=None,
                risk_score=round(random.uniform(8, 10), 2)
            ))

    return logs


def _generate_exfiltration_session() -> list:
    """Generate data exfiltration session (large outbound transfer)."""
    src_ip = random.choice(INTERNAL_IPS)
    dst_ip = random.choice(EXTERNAL_IPS)
    src_port = random.randint(40000, 65535)
    dst_port = random.choice([443, 8080, 9000])
    protocol = 'TCP'

    log_count = random.randint(20, 100)
    base_time = _random_timestamp()

    logs = []
    for i in range(log_count):
        timestamp = base_time + timedelta(seconds=random.uniform(1.0, 10.0) * i)

        flags = "ACK" if i > 0 else "SYN"
        if i == log_count - 1:
            flags = "FIN"

        logs.append(LogEntry(
            timestamp=timestamp,
            src_ip=src_ip,
            dst_ip=dst_ip,
            src_port=src_port,
            dst_port=dst_port,
            protocol=protocol,
            bytes_sent=random.randint(50000, 500000),  # Large outbound
            bytes_received=random.randint(100, 1000),   # Small inbound
            packets=random.randint(100, 1000),
            duration=round(random.uniform(5.0, 30.0), 2),
            action='allow',
            severity='high',
            is_anomaly=False,
            attack_type='exfiltration',
            flags=flags,
            risk_score=round(random.uniform(7, 10), 2)
        ))

    return logs


def _generate_anomaly_session() -> list:
    """Generate anomaly session with unusual characteristics."""
    src_ip = random.choice(INTERNAL_IPS + EXTERNAL_IPS)
    dst_ip = random.choice(INTERNAL_IPS + EXTERNAL_IPS)
    src_port = random.randint(1024, 65535)
    dst_port = random.randint(1024, 65535)  # Unusual port
    protocol = random.choice(['TCP', 'UDP', 'ICMP'])

    log_count = random.randint(10, 50)

    # Odd hour traffic (2-5 AM)
    base_time = _random_timestamp().replace(hour=random.randint(2, 5))

    logs = []
    for i in range(log_count):
        timestamp = base_time + timedelta(seconds=random.uniform(0.5, 20.0) * i)

        # High anomaly rate (>50%)
        is_anomaly = random.random() < 0.6

        logs.append(LogEntry(
            timestamp=timestamp,
            src_ip=src_ip,
            dst_ip=dst_ip,
            src_port=src_port,
            dst_port=dst_port,
            protocol=protocol,
            bytes_sent=random.randint(100000, 1000000),  # Unusual size
            bytes_received=random.randint(100000, 1000000),
            packets=random.randint(1000, 5000),
            duration=round(random.uniform(10.0, 100.0), 2),
            action=random.choice(['allow', 'deny']),
            severity=random.choice(['medium', 'high']),
            is_anomaly=is_anomaly,
            attack_type=None,
            flags=None,
            risk_score=round(random.uniform(5, 8), 2)
        ))

    return logs
