"""Optional MQTT subscriber bridge connecting Mosquitto broker telemetry to Digital Twin Fusion."""
from __future__ import annotations

import json
import logging
import threading
from datetime import datetime, timezone

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.websocket import ws_manager
from app.models.entities import Asset, Device, Telemetry
from app.services.fusion import fuse_asset_observation

logger = logging.getLogger("constructtwin.mqtt")
settings = get_settings()


class MQTTTelemetryBridge:
    def __init__(self) -> None:
        self._client = None
        self._running = False
        self._connected = False

    @property
    def connected(self) -> bool:
        return self._connected

    def start(self) -> None:
        if not settings.MQTT_ENABLED:
            logger.info("MQTT bridge disabled (MQTT_ENABLED=false).")
            return
        try:
            import paho.mqtt.client as mqtt  # type: ignore

            self._client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="ctai-api-bridge")
            if settings.MQTT_USERNAME:
                self._client.username_pw_set(settings.MQTT_USERNAME, settings.MQTT_PASSWORD)
            if settings.MQTT_TLS_ENABLED:
                self._client.tls_set()

            def on_connect(client, _userdata, _flags, reason_code, _props=None):
                self._connected = (reason_code == 0)
                topic = f"{settings.MQTT_TOPIC_PREFIX}/+/telemetry"
                client.subscribe(topic, qos=1)
                logger.info("MQTT connected (rc=%s), subscribed %s", reason_code, topic)

            def on_message(_client, _userdata, msg):
                self._handle_payload(msg.payload)

            self._client.on_connect = on_connect
            self._client.on_message = on_message
            self._client.connect_async(settings.MQTT_HOST, settings.MQTT_PORT, keepalive=60)
            self._running = True
            t = threading.Thread(target=self._client.loop_forever, daemon=True)
            t.start()
        except Exception as exc:
            logger.warning("MQTT bridge failed to start: %s", exc)

    def stop(self) -> None:
        if self._client and self._running:
            try:
                self._client.disconnect()
            except Exception:
                pass
            self._running = False
            self._connected = False

    def _handle_payload(self, raw: bytes) -> None:
        try:
            data = json.loads(raw.decode("utf-8"))
            dev_code = data.get("device_id") or data.get("device_code")
            if not dev_code:
                return
            db = SessionLocal()
            try:
                device = db.query(Device).filter(Device.device_code == dev_code).first()
                if not device:
                    return
                now = datetime.now(timezone.utc)
                rec = Telemetry(
                    organization_id=device.organization_id,
                    project_id=device.project_id,
                    device_id=device.id,
                    asset_id=device.asset_id,
                    sequence_num=int(data.get("sequence", 0)),
                    temperature_c=data.get("temperature"),
                    humidity_pct=data.get("humidity"),
                    vibration_mms=data.get("vibration"),
                    current_a=data.get("current"),
                    voltage_v=data.get("voltage"),
                    light_lux=data.get("light"),
                    battery_pct=data.get("battery"),
                    connection_quality=data.get("connection_quality"),
                    data_source=str(data.get("data_source", "SIMULATED")).upper(),
                    recorded_at=now,
                )
                db.add(rec)
                device.last_seen_at = now
                device.status = "ONLINE"
                if data.get("battery") is not None:
                    device.battery_pct = float(data["battery"])

                if device.asset_id:
                    asset = db.get(Asset, device.asset_id)
                    if asset:
                        vib = float(data.get("vibration") or 0.0)
                        tmp = float(data.get("temperature") or 0.0)
                        st = "CRITICAL" if (vib >= 9.0 or tmp >= 70.0) else ("WARNING" if (vib >= 6.0 or tmp >= 55.0) else "NORMAL")
                        fuse_asset_observation(
                            db,
                            asset=asset,
                            status=st,
                            source="IOT_REAL" if rec.data_source == "REAL" else "IOT_SIMULATED",
                            confidence=0.9,
                            quality_flag=rec.data_source,
                            payload={"temperature_c": rec.temperature_c, "vibration_mms": rec.vibration_mms, "device_code": dev_code},
                            observed_at=now,
                            sequence_num=rec.sequence_num,
                            idempotency_key=f"mqtt:{dev_code}:{rec.sequence_num}:{int(now.timestamp())}" if rec.sequence_num else None,
                            event_type="TELEMETRY_UPDATE",
                        )
                        ws_manager.broadcast_sync(device.project_id, {
                            "type": "ASSET_STATE_UPDATED",
                            "asset_code": asset.asset_code,
                            "status": st,
                            "source": rec.data_source,
                            "telemetry": data,
                            "timestamp": now.isoformat(),
                        })
                db.commit()
            finally:
                db.close()
        except Exception as exc:
            logger.warning("Failed to ingest MQTT telemetry message: %s", exc)


mqtt_bridge = MQTTTelemetryBridge()
