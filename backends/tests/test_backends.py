import importlib.util
import os
import stat
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]


def _load_module(name: str, rel_path: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel_path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    import sys

    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


anonsurf = _load_module("anonsurf_backend", "anonsurf/anonsurf.py")
multitor = _load_module("multitor_backend", "multitor/multitor_macos.py")


class AnonsurfBackendTests(unittest.TestCase):
    def test_validate_config_text_in_memory_does_not_write_disk(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            sentinel = Path(tmp) / "config.ini"
            with mock.patch.object(anonsurf, "CONFIG_FILE", sentinel):
                parser, cfg, report, _meta = anonsurf.validate_config_text(
                    anonsurf.DEFAULT_CONFIG_TEXT
                )
                self.assertTrue(parser.has_section("general"))
                self.assertIsNotNone(cfg)
                self.assertIsNotNone(report)
                self.assertFalse(sentinel.exists())

    def test_validate_config_text_rejects_missing_general(self) -> None:
        with self.assertRaises(anonsurf.AnonsurfError):
            anonsurf.validate_config_text("[profile:default]\n")


class MultitorBackendTests(unittest.TestCase):
    def test_atomic_write_text_enforces_0600_mode(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "state.json"
            multitor.atomic_write_text(target, '{"ok": true}\n')
            self.assertEqual(target.read_text(encoding="utf-8"), '{"ok": true}\n')
            mode = stat.S_IMODE(target.stat().st_mode)
            self.assertEqual(mode, 0o600)

    def test_build_pac_escapes_quotes_and_newlines(self) -> None:
        cfg = multitor.InstanceConfig(
            idx=0,
            name="tor-0",
            socks_port=9050,
            control_port=9051,
            privoxy_port=8118,
            dns_port=None,
            tor_dir="/tmp/t0",
            tor_data_dir="/tmp/t0/data",
            torrc_path="/tmp/t0/torrc",
            tor_pid_path="/tmp/t0/tor.pid",
            tor_log_path="/tmp/t0/tor.log",
            privoxy_conf_path=None,
            privoxy_pid_path=None,
            privoxy_log_path=None,
            bridge_mode=False,
            bridge_lines=[],
            transport_plugin_line=None,
        )
        policy = multitor.PolicyConfig(
            rules=[
                multitor.PolicyRule(
                    name="inject",
                    target=multitor.PolicyTarget(instance="tor-0", protocol="socks5"),
                    domains=['evil.com"); alert(1); //'],
                )
            ],
            bypass_domains=['local"); alert(2); //'],
            default_target=multitor.PolicyTarget(instance="tor-0", protocol="socks5"),
        )
        pac = multitor.build_pac(policy, [cfg])
        self.assertIn(r'\"', pac)
        self.assertNotIn('evil.com"); alert(1)', pac)
        self.assertNotIn('local"); alert(2)', pac)

    def test_pid_matches_process_checks_comm(self) -> None:
        self.assertTrue(multitor.pid_matches_process(os.getpid(), "python"))
        self.assertFalse(multitor.pid_matches_process(os.getpid(), "definitely_not_this_bin"))


if __name__ == "__main__":
    unittest.main()
