import csv
import json
import io
from datetime import datetime
from sqlalchemy.orm import Session
from app.models.log_entry import LogEntry


def parse_csv(content: str, db: Session) -> int:
    """Parse CSV content and save to DB. Return count of entries saved."""
    reader = csv.DictReader(io.StringIO(content))
    entries = []

    for row in reader:
        # Parse timestamp
        timestamp_str = row.get("timestamp", "")
        try:
            timestamp = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
        except (ValueError, AttributeError):
            timestamp = datetime.utcnow()

        entry = LogEntry(
            timestamp=timestamp,
            src_ip=row.get("src_ip", "0.0.0.0"),
            dst_ip=row.get("dst_ip", "0.0.0.0"),
            src_port=int(row.get("src_port", 0)),
            dst_port=int(row.get("dst_port", 0)),
            protocol=row.get("protocol", "TCP"),
            bytes_sent=int(row.get("bytes_sent", 0)),
            bytes_received=int(row.get("bytes_received", 0)),
            packets=int(row.get("packets", 0)),
            duration=float(row.get("duration", 0.0)),
            flags=row.get("flags"),
            action=row.get("action", "allow"),
            severity=row.get("severity", "low"),
            attack_type=row.get("attack_type"),
            raw_log=str(dict(row)),
        )
        entries.append(entry)

    db.add_all(entries)
    db.commit()
    return len(entries)


def parse_json(content: str, db: Session) -> int:
    """Parse JSON content (list of objects) and save to DB. Return count."""
    try:
        data = json.loads(content)
    except json.JSONDecodeError as e:
        raise ValueError(f"Invalid JSON format: {str(e)}")

    if not isinstance(data, list):
        raise ValueError("JSON must be an array of log entries")

    entries = []

    for item in data:
        # Parse timestamp
        timestamp_str = item.get("timestamp", "")
        try:
            timestamp = datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
        except (ValueError, AttributeError):
            timestamp = datetime.utcnow()

        entry = LogEntry(
            timestamp=timestamp,
            src_ip=item.get("src_ip", "0.0.0.0"),
            dst_ip=item.get("dst_ip", "0.0.0.0"),
            src_port=int(item.get("src_port", 0)),
            dst_port=int(item.get("dst_port", 0)),
            protocol=item.get("protocol", "TCP"),
            bytes_sent=int(item.get("bytes_sent", 0)),
            bytes_received=int(item.get("bytes_received", 0)),
            packets=int(item.get("packets", 0)),
            duration=float(item.get("duration", 0.0)),
            flags=item.get("flags"),
            action=item.get("action", "allow"),
            severity=item.get("severity", "low"),
            attack_type=item.get("attack_type"),
            raw_log=json.dumps(item),
        )
        entries.append(entry)

    db.add_all(entries)
    db.commit()
    return len(entries)
