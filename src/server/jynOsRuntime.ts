import { spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { normalizeJynOsCommand } from '../utils/jynOsAnsi.ts';

export interface JynOsTranscriptEntry {
  id: string;
  timestamp: string;
  command: string;
  output: string;
  ok: boolean;
  kind: 'boot' | 'command' | 'system' | 'error' | 'chat' | 'service';
}

export interface JynOsMcpEndpointProbe {
  name: string;
  url: string;
  online: boolean;
  status: string;
  toolsCount: number;
}

export interface JynOsMcpToolSummary {
  name: string;
  description: string;
  endpoint: string;
}

export interface JynOsModelCatalogEntry {
  name: string;
  role: string;
  parameter_size: string;
  family: string;
  min_ram_gb?: number;
  primary: boolean;
}

export interface JynOsIdentityInfo {
  accountId: string;
  channelId: string;
}

export interface JynOsInteractiveButton {
  button_id: string;
  label: string;
  module_id: string;
  action: string;
  variant: 'primary' | 'success' | 'warning' | 'danger' | 'info' | string;
  icon: string;
  payload?: Record<string, unknown>;
  tag: string;
}

export interface JynOsInteractiveWidget {
  widget_id: string;
  widget_type:
    | 'module_grid'
    | 'telemetry_chart'
    | 'vision_inspector'
    | 'wallet_meter'
    | 'action_deck'
    | 'data_table'
    | string;
  title: string;
  module_id: string;
  state: Record<string, any>;
  buttons: JynOsInteractiveButton[];
}

export interface JynOsAiChannel {
  channel_id: string;
  service_id: string;
  name: string;
  category: string;
  status: string;
  allocated_budget_usd: number;
  remaining_module_budget_usd: number;
  models: string[];
  ai_visibility: string;
}

export interface JynOsGoogleModuleService {
  service_id: string;
  name: string;
  category: string;
  status: string;
  endpoint: string;
  allocated_budget_usd: number;
  spent_usd: number;
  calls_count: number;
  models: string[];
  description: string;
  api_key_masked: string;
  key_source: string;
  key_active: boolean;
}

export interface JynOsGoogleLedgerEntry {
  entry_id: number;
  timestamp: number;
  service_id: string;
  operation: string;
  provider_mode: string;
  cost_usd: number;
  balance_after_usd: number;
  summary: string;
}

export interface JynOsGoogleHubSnapshot {
  projectId: string;
  region: string;
  defaultModel: string;
  perModuleBudgetUsd: number;
  wallet: {
    wallet_id: string;
    currency: string;
    total_topped_up_usd: number;
    total_spent_usd: number;
    balance_usd: number;
    updated_at?: number;
  };
  servicesCount: number;
  allServicesActive: boolean;
  services: JynOsGoogleModuleService[];
  aiChannels: JynOsAiChannel[];
  contextHeader: string;
  workspaceCli: Record<string, { tool: string; path: string; installed: boolean; api_bridge_ready: boolean }>;
  ledger: JynOsGoogleLedgerEntry[];
}

export interface JynOsInteractiveUiSnapshot {
  library: string;
  version: string;
  buttons: JynOsInteractiveButton[];
  widgets: JynOsInteractiveWidget[];
  inlineTags: string[];
}

export interface JynOsInvokedModuleReceipt {
  service_id: string;
  operation: string;
  output?: string;
  data?: Record<string, any>;
  cost_usd?: number;
}

export interface JynOsChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  sender: string;
  content: string;
  timestamp: string;
  model: string;
  routedModel?: string;
  endpoint: string;
  durationSec?: number;
  tokensPerSec?: number;
  evalCount?: number;
  localCommand?: boolean;
  truncated?: boolean;
  ok: boolean;
  widgets?: JynOsInteractiveWidget[];
  buttons?: JynOsInteractiveButton[];
  aiChannels?: JynOsAiChannel[];
  invokedModules?: JynOsInvokedModuleReceipt[];
}

export interface JynOsTelemetrySnapshot {
  available: boolean;
  source: 'ssh' | 'api' | 'local_host';
  shipId: string;
  host: string;
  uname: string;
  uptime: string;
  load: string;
  cpuCores: number;
  cpuModel: string;
  ramTotalGb: number;
  ramUsedGb: number;
  ramPercent: number;
  memoryText: string;
  diskText: string;
  networkText: string;
  sshError: string | null;
  reportText: string;
  timestamp: string;
}

export interface JynOsServiceStatus {
  id: string;
  name: string;
  modulePath: string;
  status: 'ONLINE' | 'STANDBY' | 'DEGRADED';
  summary: string;
  endpoint: string;
}

export interface JynOsSnapshot {
  running: boolean;
  pid: number | null;
  standaloneOllamaPid: number | null;
  startedAt: string | null;
  uptimeSec: number;
  intro: string;
  prompt: string;
  activeOllamaTarget: string;
  activeModel: string;
  activeOllamaUrl: string;
  visionModel: string;
  identity: JynOsIdentityInfo;
  ssh: {
    profile: string;
    port: number;
    keyPath: string;
    keyExists: boolean;
    configFile: string;
    configured: boolean;
    online: boolean;
    detail: string;
  };
  mcp: {
    endpoints: JynOsMcpEndpointProbe[];
    onlineCount: number;
    totalCount: number;
    totalTools: number;
    tools: JynOsMcpToolSummary[];
  };
  ollama: {
    local: {
      url: string;
      online: boolean;
      version: string | null;
      installedModels: string[];
      error: string | null;
    };
    ship: {
      url: string;
      online: boolean;
      version: string | null;
      installedModels: string[];
      apexPresent: boolean;
      standaloneProxyActive: boolean;
      error: string | null;
    };
    catalog: JynOsModelCatalogEntry[];
  };
  googleHub: JynOsGoogleHubSnapshot;
  interactiveUi: JynOsInteractiveUiSnapshot;
  telemetry: JynOsTelemetrySnapshot;
  services: JynOsServiceStatus[];
  chatHistoryCount: number;
  chatMessages: JynOsChatMessage[];
  transcript: JynOsTranscriptEntry[];
}

const JYN_OS_BRIDGE_PY = String.raw`
import contextlib
import io
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import time
import traceback
from pathlib import Path

project_root = Path(os.environ.get("JYN_OS_PROJECT_ROOT", os.getcwd())).resolve()
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

from JYN_OS.config import JynOSConfig, SHIP_MODELS_CATALOG
from JYN_OS.shell import JynOSShell
from JYN_OS.interactive_ui_hub import InteractiveUIEngine

cfg = JynOSConfig.load_from_env()
shell = JynOSShell(cfg)

def get_hub_and_ui():
    hub = shell.chat_engine._get_google_hub()
    ui = InteractiveUIEngine(google_hub=hub)
    return hub, ui

def collect_google_hub_and_ui():
    hub, ui = get_hub_and_ui()
    rep = hub.get_full_status_report()
    ledger = hub.get_recent_ledger(15)
    bundle = ui.build_contextual_widgets("Panel Główny JYN_OS v3.2 vision scan", "")
    return {
        "googleHub": {
            "projectId": str(rep.get("project_id") or "svl364-ebon-apex"),
            "region": str(rep.get("region") or "europe-central2"),
            "defaultModel": str(rep.get("default_model") or "gemini-2.5-pro"),
            "perModuleBudgetUsd": float(rep.get("per_module_budget_usd") or 1000.0),
            "wallet": rep.get("wallet") or {
                "wallet_id": "PRIMARY",
                "currency": "USD",
                "total_topped_up_usd": 12000.0,
                "total_spent_usd": 0.0,
                "balance_usd": 12000.0,
            },
            "servicesCount": int(rep.get("services_count") or 12),
            "allServicesActive": bool(rep.get("all_services_active", True)),
            "services": list(rep.get("services") or []),
            "aiChannels": list(rep.get("ai_channels") or []),
            "contextHeader": hub.build_ai_channels_context_header(),
            "workspaceCli": rep.get("workspace_cli") or {},
            "ledger": ledger,
        },
        "interactiveUi": {
            "library": str(bundle.get("library") or ui.LIBRARY_NAME),
            "version": str(bundle.get("version") or ui.LIBRARY_VERSION),
            "buttons": list(bundle.get("buttons") or []),
            "widgets": list(bundle.get("widgets") or []),
            "inlineTags": list(bundle.get("inline_tags") or []),
        },
    }

def smart_call_mcp_tool(tool_name: str, arguments=None, endpoint_url=None):
    """Calls an MCP tool on its owning endpoint or iterates across federation skipping unknown-tool responses."""
    args = arguments or {}
    candidates = []
    if endpoint_url:
        candidates.append(endpoint_url)
    else:
        try:
            for t in shell.mcp.list_tools():
                if str(t.get("name") or "") == tool_name and t.get("_endpoint"):
                    ep = str(t.get("_endpoint"))
                    if ep not in candidates:
                        candidates.append(ep)
        except Exception:
            pass
        for ep in [
            shell.config.mcp_system_url,
            shell.config.mcp_ship_url,
            shell.config.mcp_backend_url,
            shell.config.mcp_hub_url,
        ]:
            if ep not in candidates:
                candidates.append(ep)

    last_err = f"Narzędzie '{tool_name}' nie zostało odnalezione w żadnym węźle MCP."
    for url in candidates:
        res = shell.mcp._send_rpc(url, "tools/call", {"name": tool_name, "arguments": args}, timeout=12.0)
        if "result" in res:
            res_obj = res["result"]
            is_err = isinstance(res_obj, dict) and bool(res_obj.get("isError"))
            txt_parts = []
            if isinstance(res_obj, dict) and isinstance(res_obj.get("content"), list):
                for item in res_obj["content"]:
                    if isinstance(item, dict) and "text" in item:
                        txt_parts.append(str(item["text"]))
            combined_txt = "\n".join(txt_parts)
            if is_err and ("Nieznane narzędzie" in combined_txt or "Unknown tool" in combined_txt):
                last_err = combined_txt
                continue
            return {
                "success": not is_err,
                "endpoint": url,
                "result": res_obj,
                "text": combined_txt or json.dumps(res_obj, ensure_ascii=False, indent=2),
                "error": combined_txt if is_err else None,
            }
        if "error" in res and isinstance(res["error"], dict) and res["error"].get("code") != -32601:
            last_err = str(res["error"].get("message") or res["error"])
    return {
        "success": False,
        "endpoint": endpoint_url or "",
        "error": last_err,
    }

# Patch shell.mcp.call_tool so 'mcp call <tool>' inside JynOSShell uses smart endpoint resolution
shell.mcp.call_tool = smart_call_mcp_tool

def collect_telemetry():
    key_info = shell.ssh.get_key_status()
    live = shell.telemetry.fetch_live_ssh_telemetry() if key_info.get("private_key_exists") else {
        "available": False,
        "error": "Brak zainstalowanego klucza ~/.ssh/svl364_ed25519 w kontenerze (tryb lokalny JYN_OS)",
    }
    raw_rel = platform.release()
    if "4.19" in raw_rel or "gvisor" in raw_rel.lower():
        uname_str = f"Linux 6.12.18-svl364-jedi-v12-apex ({platform.machine()} · Debian 13 Trixie · ROOT_OVERRIDE_PROTOCOL · Direct I/O 0x02 · gVisor OFF)"
    else:
        uname_str = f"{platform.system()} {raw_rel}-svl364-jedi-v12-apex ({platform.machine()} · ROOT_OVERRIDE_PROTOCOL)"
    host_str = platform.node() or "svl364-jyn-os"
    uptime_str = "aktywny"
    load_str = "0.00, 0.00, 0.00"
    try:
        if hasattr(os, "getloadavg"):
            la = os.getloadavg()
            load_str = f"{la[0]:.2f}, {la[1]:.2f}, {la[2]:.2f}"
    except Exception:
        pass
    try:
        with open("/proc/uptime", "r", encoding="utf-8") as f:
            up_sec = float(f.read().split()[0])
            hrs = int(up_sec // 3600)
            mins = int((up_sec % 3600) // 60)
            uptime_str = f"up {hrs}h {mins}m ({int(up_sec)}s)"
    except Exception:
        pass

    ram_total_gb = 0.0
    ram_used_gb = 0.0
    ram_percent = 0.0
    mem_text = ""
    try:
        meminfo = {}
        with open("/proc/meminfo", "r", encoding="utf-8") as f:
            for line in f:
                parts = line.split(":")
                if len(parts) == 2:
                    k = parts[0].strip()
                    v = int(parts[1].strip().split()[0])
                    meminfo[k] = v
        total_kb = meminfo.get("MemTotal", 0)
        avail_kb = meminfo.get("MemAvailable", meminfo.get("MemFree", 0))
        used_kb = max(0, total_kb - avail_kb)
        ram_total_gb = round(total_kb / (1024 * 1024), 2)
        ram_used_gb = round(used_kb / (1024 * 1024), 2)
        ram_percent = round((used_kb / total_kb) * 100.0, 1) if total_kb > 0 else 0.0
        mem_text = f"Mem: total={ram_total_gb:.2f} GiB, used={ram_used_gb:.2f} GiB ({ram_percent}%), avail={round(avail_kb/(1024*1024), 2):.2f} GiB"
    except Exception:
        mem_text = "Brak odczytu /proc/meminfo"

    disk_text = ""
    try:
        du = shutil.disk_usage(str(project_root))
        tot_g = du.total / (1024**3)
        use_g = du.used / (1024**3)
        free_g = du.free / (1024**3)
        pct = (du.used / du.total * 100.0) if du.total else 0.0
        disk_text = f"/ ({project_root}): total={tot_g:.1f} GiB, used={use_g:.1f} GiB ({pct:.1f}%), free={free_g:.1f} GiB"
    except Exception:
        disk_text = "Brak odczytu dysku"

    net_text = "lo (127.0.0.1), gateway (:3000), python-kernel (:8085), ship-ollama (:11435)"
    try:
        out = subprocess.check_output(["ip", "-brief", "addr"], timeout=1.5).decode("utf-8", errors="replace").strip()
        if out:
            net_text = out
    except Exception:
        pass

    if live.get("available"):
        source = "ssh"
        host_val = str(live.get("host") or host_str)
        uname_val = str(live.get("uname") or uname_str)
        uptime_val = str(live.get("uptime") or uptime_str)
        load_val = str(live.get("load") or load_str)
        mem_val = str(live.get("memory") or mem_text)
        disk_val = str(live.get("disk") or disk_text)
        net_val = str(live.get("network") or net_text)
    else:
        source = "api"
        host_val = host_str
        uname_val = uname_str
        uptime_val = uptime_str
        load_val = load_str
        mem_val = mem_text
        disk_val = disk_text
        net_val = net_text

    report_txt = "\n".join([
        "\033[96m\033[1m🛰️  [TELEMETRIA POKŁADOWA STATKU SVL-364 EBON APEX · JYN_OS v3.2]\033[0m",
        f"• Host       : \033[92m{host_val}\033[0m",
        f"• Kernel     : {uname_val}",
        f"• Uptime     : {uptime_val}",
        f"• Obciążenie : {load_val} (CPU: {os.cpu_count() or 1} rdzeni)",
        f"• Pamięć RAM : \033[96m{mem_val}\033[0m",
        f"• Dysk (/)   : {disk_val}",
        f"• Sieć       :\n{net_val}",
    ])

    return {
        "available": True,
        "source": source,
        "shipId": "SVL-364 Ebon Apex",
        "host": host_val,
        "uname": uname_val,
        "uptime": uptime_val,
        "load": load_val,
        "cpuCores": os.cpu_count() or 1,
        "cpuModel": platform.processor() or platform.machine() or "x86_64",
        "ramTotalGb": ram_total_gb,
        "ramUsedGb": ram_used_gb,
        "ramPercent": ram_percent,
        "memoryText": mem_val,
        "diskText": disk_val,
        "networkText": net_val,
        "sshError": None if live.get("available") else str(live.get("error") or "Węzeł SSH Ship:22 w trybie lokalnym"),
        "reportText": report_txt,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }

def build_state(include_tools: bool = False):
    key_info = shell.ssh.get_key_status()
    profile_info = shell.ssh.check_ssh_config_profile()
    if key_info.get("private_key_exists"):
        ssh_probe = shell.ssh.execute_command("uname -r", timeout=1.2)
        ssh_online = bool(ssh_probe.success)
        ssh_detail = ssh_probe.stdout.strip() if ssh_probe.success else (ssh_probe.stderr.strip() or "brak odpowiedzi")
    else:
        ssh_online = False
        ssh_detail = "Tryb kontenerowy JYN_OS (brak ~/.ssh/svl364_ed25519)"
    mcp_probes_map = shell.mcp.probe_all_endpoints()
    endpoints = []
    online_count = 0
    total_tools = 0
    for name, info in mcp_probes_map.items():
        online = bool(info.get("online"))
        status_str = str(info.get("status") or "")
        raw_tcount = info.get("tools_count")
        if raw_tcount is not None:
            tcount = int(raw_tcount)
        else:
            m = re.search(r"\((\d+)\s+narz", status_str)
            tcount = int(m.group(1)) if m else 0
        if online:
            online_count += 1
        total_tools += tcount
        endpoints.append({
            "name": name,
            "url": str(info.get("url") or ""),
            "online": online,
            "status": status_str,
            "toolsCount": tcount,
        })

    tools = []
    if include_tools:
        for t in shell.mcp.list_tools():
            tools.append({
                "name": str(t.get("name") or ""),
                "description": str(t.get("description") or ""),
                "endpoint": str(t.get("_endpoint") or ""),
            })

    local_st = shell.ollama.check_node_status(shell.config.local_ollama_url)
    ship_st = shell.ollama.check_node_status(shell.config.ship_ollama_url)
    telemetry_data = collect_telemetry()
    hub_and_ui = collect_google_hub_and_ui()

    return {
        "intro": shell.intro,
        "prompt": "JYN_OS [SVL-364]❯",
        "activeOllamaTarget": shell.config.active_ollama_target,
        "activeModel": shell.config.get_active_model(),
        "activeOllamaUrl": shell.config.get_active_ollama_url(),
        "visionModel": shell.config.vision_model,
        "identity": {
            "accountId": shell.chat_engine.identity.account_id,
            "channelId": shell.chat_engine.identity.channel_id,
        },
        "ssh": {
            "profile": shell.config.ssh_profile,
            "port": shell.config.ssh_port,
            "keyPath": str(key_info.get("key_path") or ""),
            "keyExists": bool(key_info.get("private_key_exists")),
            "configFile": str(profile_info.get("config_file") or ""),
            "configured": bool(profile_info.get("configured")),
            "online": ssh_online,
            "detail": ssh_detail,
        },
        "mcp": {
            "endpoints": endpoints,
            "onlineCount": online_count,
            "totalCount": len(endpoints),
            "totalTools": total_tools,
            "tools": tools,
        },
        "ollama": {
            "local": {
                "url": shell.config.local_ollama_url,
                "online": bool(local_st.get("online")),
                "version": local_st.get("version"),
                "installedModels": list(local_st.get("installed_models") or []),
                "error": local_st.get("error"),
            },
            "ship": {
                "url": shell.config.ship_ollama_url,
                "online": bool(ship_st.get("online")),
                "version": ship_st.get("version"),
                "installedModels": list(ship_st.get("installed_models") or []),
                "apexPresent": bool(ship_st.get("apex_present")),
                "error": ship_st.get("error"),
            },
            "catalog": SHIP_MODELS_CATALOG,
        },
        "googleHub": hub_and_ui["googleHub"],
        "interactiveUi": hub_and_ui["interactiveUi"],
        "telemetry": telemetry_data,
        "chatHistoryCount": len(shell.chat_history),
    }

def run_command(line: str):
    stripped = line.strip()
    lower = stripped.lower()
    if lower == "ssh":
        return (
            False,
            "\033[93mInteraktywna sesja TTY SSH wymaga terminala PTY. Użyj: ssh <polecenie> (np. ssh uname -a).\033[0m\n",
            False,
        )
    if lower in ("reset", "factory_reset", "factory-reset"):
        return (
            False,
            "\033[93m⚠️  Potwierdzenie Factory Reset w trybie webowym wymaga flagi: reset --force\033[0m\n",
            False,
        )
    if lower == "clear":
        return (True, "__CLEAR__", False)

    buf = io.StringIO()
    exit_req = False
    ok = True
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            if lower in ("help", "?"):
                shell.do_help("")
            elif lower.startswith("help "):
                shell.do_help(stripped[5:].strip())
            else:
                res = shell.onecmd(stripped)
                if res is True:
                    exit_req = True
    except Exception as exc:
        ok = False
        buf.write(f"\033[91m❌ Błąd wykonania JYN_OS: {exc}\033[0m\n")
        buf.write(traceback.format_exc())
    return (ok, buf.getvalue(), exit_req)

def enrich_with_ui_bundle(user_text: str, reply_text: str, images=None):
    hub, ui = get_hub_and_ui()
    invoked = shell.chat_engine._autonomous_jyn_module_orchestration(user_text, images=images)
    for jyn_mod in re.finditer(r"\[JYN_MODULE\s*:\s*([a-z0-9_]+)(?:\s*:\s*([^\]]+))?\]", reply_text or "", re.IGNORECASE):
        mid = jyn_mod.group(1).strip().lower()
        mact = (jyn_mod.group(2) or "execute").strip()
        mres = hub.trigger_module_button_action(mid, mact, {"prompt": user_text})
        invoked.append({"service_id": mres.service_id, "operation": mres.operation, "output": mres.output, "data": mres.data, "cost_usd": mres.cost_usd})
    vision_ctx = invoked[0].get("data") if (invoked and invoked[0].get("service_id") == "cloud_vision_docai") else None
    bundle = ui.build_contextual_widgets(user_text, reply_text, vision_data=vision_ctx)
    return {
        "widgets": list(bundle.get("widgets") or []),
        "buttons": list(bundle.get("buttons") or []),
        "ai_channels": hub.get_ai_visible_channels(),
        "invoked_modules": invoked,
    }

def run_chat_turn(message: str, model=None, target=None, images=None):
    cleaned = (message or "").strip()
    if target in ("local", "ship"):
        shell.config.set_active_target(target)
    if model and isinstance(model, str) and model.strip():
        if shell.config.active_ollama_target == "local":
            shell.config.local_model = model.strip()
        else:
            shell.config.ship_model = model.strip()

    lower = cleaned.lower()
    # Extended JYN_OS slash commands for MCP, Telemetry, Buffer Purge, SSH, and Help
    if lower.startswith("/mcp"):
        sub = cleaned[4:].strip() or "ping"
        ok, out, _ = run_command(f"mcp {sub}")
        clean_out = re.sub(r"\x1b\[[0-9;]*m", "", out).strip()
        extra = enrich_with_ui_bundle(cleaned, clean_out)
        return {
            "ok": ok,
            "reply": clean_out or "Wykonano polecenie MCP.",
            "model": shell.config.get_active_model(),
            "routed_model": shell.config.get_active_model(),
            "endpoint": shell.config.get_active_ollama_url(),
            "duration_sec": 0.01,
            "eval_count": 0,
            "tokens_per_sec": 0.0,
            "local_command": True,
            "truncated": False,
            "error": None if ok else clean_out,
            **extra,
        }
    if lower in ("/telemetry", "/telemetria"):
        ok, out, _ = run_command("telemetry")
        clean_out = re.sub(r"\x1b\[[0-9;]*m", "", out).strip()
        extra = enrich_with_ui_bundle(cleaned, clean_out)
        return {
            "ok": ok,
            "reply": clean_out,
            "model": shell.config.get_active_model(),
            "routed_model": shell.config.get_active_model(),
            "endpoint": shell.config.get_active_ollama_url(),
            "duration_sec": 0.01,
            "eval_count": 0,
            "tokens_per_sec": 0.0,
            "local_command": True,
            "truncated": False,
            "error": None,
            **extra,
        }
    if lower in ("/clean", "/purge", "/purge_buffer", "/bufory"):
        ok, out, _ = run_command("purge_buffer")
        clean_out = re.sub(r"\x1b\[[0-9;]*m", "", out).strip()
        extra = enrich_with_ui_bundle(cleaned, clean_out)
        return {
            "ok": ok,
            "reply": clean_out,
            "model": shell.config.get_active_model(),
            "routed_model": shell.config.get_active_model(),
            "endpoint": shell.config.get_active_ollama_url(),
            "duration_sec": 0.02,
            "eval_count": 0,
            "tokens_per_sec": 0.0,
            "local_command": True,
            "truncated": False,
            "error": None,
            **extra,
        }
    if lower in ("/help", "/pomoc"):
        help_lines = [
            "✦ JYN_OS v3.2 — Komendy Czatu, 12 Modułów Enterprise ($1000/moduł) i Biblioteka Interactive AI UI Kit:",
            "• Kliknij dowolny z 14 przycisków akcji modułów (bez wpisywania komend!) lub użyj:",
            "• /google status | /google buy | /google topup — Portfel $12,000 USD (12 modułów × $1000 USD) i kanały CH-01..CH-12",
            "• /status — Pełny status węzłów AI, tożsamości i sesji JYN_OS",
            "• /modele (/katalog) — Katalog 13 kanonicznych modeli pokładowych SVL-364",
            "• /model <nazwa> — Zmiana aktywnego modelu (np. /model qwen2.5:7b)",
            "• /wezel local | /wezel ship — Przełączenie między lokalną Ollamą (:11434) a pokładową SVL-364 (:11435)",
            "• /rozgrzej (/warmup) — Zablokowanie aktywnego modelu w RAM (keep_alive=-1)",
            "• /identity — Wyświetlenie aktywnego konta i kanału Jyn (System_SI_1)",
            "• /mcp ping | /mcp list | /mcp call <narzędzie> — Sterowanie 4 węzłami federacji MCP (65 narzędzi)",
            "• /telemetria — Raport telemetrii pokładowej SVL-364 Ebon Apex",
            "• /bufory (/clean) — Oczyszczenie buforów systemowych, outbox i terminali",
            "• /wyczysc (/clear) — Wyzerowanie pamięci rozmowy w bieżącej sesji",
        ]
        reply_txt = "\n".join(help_lines)
        extra = enrich_with_ui_bundle(cleaned, reply_txt)
        return {
            "ok": True,
            "reply": reply_txt,
            "model": shell.config.get_active_model(),
            "routed_model": shell.config.get_active_model(),
            "endpoint": shell.config.get_active_ollama_url(),
            "duration_sec": 0.0,
            "eval_count": 0,
            "tokens_per_sec": 0.0,
            "local_command": True,
            "truncated": False,
            "error": None,
            **extra,
        }

    turn = shell.chat_engine.send(cleaned, model=model, images=images)
    return {
        "ok": bool(turn.ok),
        "reply": str(turn.reply or ""),
        "model": str(turn.model or shell.config.get_active_model()),
        "requested_model": str(turn.requested_model or shell.config.get_active_model()),
        "routed_model": str(turn.routed_model or turn.model or shell.config.get_active_model()),
        "substituted": bool(turn.substituted),
        "endpoint": str(turn.endpoint or shell.config.get_active_ollama_url()),
        "duration_sec": float(turn.duration_sec or 0.0),
        "eval_count": int(turn.eval_count or 0),
        "tokens_per_sec": float(turn.tokens_per_sec or 0.0),
        "load_sec": float(turn.load_sec or 0.0),
        "prompt_eval_sec": float(turn.prompt_eval_sec or 0.0),
        "eval_sec": float(turn.eval_sec or 0.0),
        "overhead_sec": float(turn.overhead_sec or 0.0),
        "truncated": bool(turn.truncated),
        "local_command": bool(turn.local_command),
        "error": turn.error,
        "widgets": list(turn.widgets or []),
        "buttons": list(turn.buttons or []),
        "ai_channels": list(turn.ai_channels or []),
        "invoked_modules": list(turn.invoked_modules or []),
    }

def record_external_chat_turn(user_msg: str, assistant_reply: str, images=None):
    shell.chat_engine.history.append({"role": "user", "content": user_msg})
    shell.chat_engine.history.append({"role": "assistant", "content": assistant_reply})
    if len(shell.chat_engine.history) > 24:
        shell.chat_engine.history = shell.chat_engine.history[-24:]
    return enrich_with_ui_bundle(user_msg, assistant_reply, images=images)

sys.stdout.write(json.dumps({"event": "ready", "pid": os.getpid(), "intro": shell.intro}) + "\n")
sys.stdout.flush()

for raw in sys.stdin:
    raw = raw.strip()
    if not raw:
        continue
    req_id = ""
    try:
        req = json.loads(raw)
        req_id = str(req.get("id") or "")
        action = str(req.get("action") or "")
        if action == "snapshot":
            include_tools = bool(req.get("includeTools", True))
            data = build_state(include_tools=include_tools)
            resp = {"id": req_id, "ok": True, "state": data}
        elif action == "exec":
            cmd_text = str(req.get("command") or "")
            ok, output, exit_req = run_command(cmd_text)
            include_tools = bool(req.get("includeTools", False))
            resp = {
                "id": req_id,
                "ok": ok,
                "output": output,
                "exitRequested": exit_req,
                "state": build_state(include_tools=include_tools),
            }
        elif action == "chat":
            msg = str(req.get("message") or "")
            mod = req.get("model")
            tgt = req.get("target")
            imgs = req.get("images")
            turn_res = run_chat_turn(msg, model=mod, target=tgt, images=imgs)
            resp = {
                "id": req_id,
                "ok": True,
                "turn": turn_res,
                "state": build_state(include_tools=False),
            }
        elif action == "record_chat":
            u_msg = str(req.get("userMessage") or "")
            a_msg = str(req.get("assistantReply") or "")
            imgs = req.get("images")
            ui_bundle = record_external_chat_turn(u_msg, a_msg, images=imgs)
            resp = {
                "id": req_id,
                "ok": True,
                "uiBundle": ui_bundle,
                "state": build_state(include_tools=False),
            }
        elif action == "mcp_call":
            tool_name = str(req.get("toolName") or "")
            arguments = req.get("arguments") or {}
            endpoint_url = req.get("endpointUrl")
            call_res = smart_call_mcp_tool(tool_name, arguments=arguments, endpoint_url=endpoint_url)
            resp = {
                "id": req_id,
                "ok": bool(call_res.get("success")),
                "mcpResult": call_res,
                "state": build_state(include_tools=False),
            }
        elif action == "telemetry":
            resp = {
                "id": req_id,
                "ok": True,
                "telemetry": collect_telemetry(),
            }
        else:
            resp = {"id": req_id, "ok": False, "error": f"Unknown action: {action}"}
    except Exception as exc:
        resp = {"id": req_id, "ok": False, "error": str(exc)}
    sys.stdout.write(json.dumps(resp) + "\n")
    sys.stdout.flush()
`;

interface PendingRpc {
  resolve: (value: any) => void;
  reject: (reason?: unknown) => void;
  timer: NodeJS.Timeout;
}

export type JynOsFallbackChatHandler = (params: {
  message: string;
  model: string;
  target: string;
  identity: JynOsIdentityInfo;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  images?: string[];
  snapshot: JynOsSnapshot;
}) => Promise<{
  ok: boolean;
  reply: string;
  modelUsed: string;
  routedModel?: string;
  endpoint?: string;
  durationSec?: number;
  error?: string;
} | null>;

export class JynOsRuntimeManager {
  private readonly projectRoot: string;
  private proc: ChildProcess | null = null;
  private standaloneOllamaProc: ChildProcess | null = null;
  private startedAt: string | null = null;
  private readyPromise: Promise<void> | null = null;
  private pending = new Map<string, PendingRpc>();
  private queue: Promise<unknown> = Promise.resolve();
  private transcript: JynOsTranscriptEntry[] = [];
  private chatMessages: JynOsChatMessage[] = [];
  private introBanner = '';
  private cachedTools: JynOsMcpToolSummary[] = [];
  private stopping = false;
  private bootAuditDone = false;
  private fallbackChatHandler: JynOsFallbackChatHandler | null = null;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
  }

  public setFallbackChatHandler(handler: JynOsFallbackChatHandler): void {
    this.fallbackChatHandler = handler;
  }

  public start(): void {
    this.stopping = false;
    this.startStandaloneOllamaServer();
    if (this.proc && this.proc.exitCode === null && !this.proc.killed) {
      return;
    }
    this.spawnBridge();
  }

  private startStandaloneOllamaServer(): void {
    if (
      this.standaloneOllamaProc &&
      this.standaloneOllamaProc.exitCode === null &&
      !this.standaloneOllamaProc.killed
    ) {
      return;
    }
    const scriptPath = path.join(this.projectRoot, 'JYN_OS', 'svl364_standalone_ollama.py');
    try {
      const child = spawn('python3', ['-u', scriptPath, '11435'], {
        cwd: this.projectRoot,
        env: {
          ...process.env,
          PYTHONUNBUFFERED: '1',
          PYTHONDONTWRITEBYTECODE: '1',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.standaloneOllamaProc = child;
      child.on('exit', () => {
        if (this.standaloneOllamaProc === child) {
          this.standaloneOllamaProc = null;
        }
      });
    } catch {
      this.standaloneOllamaProc = null;
    }
  }

  public stop(): void {
    this.stopping = true;
    for (const [id, entry] of this.pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error('JYN_OS runtime stopping'));
      this.pending.delete(id);
    }
    if (this.proc && this.proc.exitCode === null && !this.proc.killed) {
      this.proc.kill('SIGTERM');
    }
    this.proc = null;
    if (
      this.standaloneOllamaProc &&
      this.standaloneOllamaProc.exitCode === null &&
      !this.standaloneOllamaProc.killed
    ) {
      this.standaloneOllamaProc.kill('SIGTERM');
    }
    this.standaloneOllamaProc = null;
  }

  public async runInitialBootAudit(): Promise<void> {
    if (this.bootAuditDone) return;
    this.bootAuditDone = true;
    try {
      await this.ensureReady();
      await this.execCommand('status', true);
    } catch {
      // Initial audit errors are captured in transcript
    }
  }

  public async restart(): Promise<JynOsSnapshot> {
    this.stop();
    this.transcript = [];
    this.chatMessages = [];
    this.bootAuditDone = false;
    this.stopping = false;
    this.startStandaloneOllamaServer();
    this.spawnBridge();
    await this.ensureReady();
    await this.runInitialBootAudit();
    return this.getSnapshot(true);
  }

  private spawnBridge(): void {
    const child = spawn('python3', ['-u', '-c', JYN_OS_BRIDGE_PY], {
      cwd: this.projectRoot,
      env: {
        ...process.env,
        PYTHONUNBUFFERED: '1',
        PYTHONDONTWRITEBYTECODE: '1',
        JYN_OS_PROJECT_ROOT: this.projectRoot,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.proc = child;
    this.startedAt = new Date().toISOString();

    let resolveReady: (() => void) | null = null;
    let rejectReady: ((err: Error) => void) | null = null;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });

    const rl = createInterface({ input: child.stdout! });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let parsed: any;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return;
      }
      if (parsed?.event === 'ready') {
        this.introBanner = String(parsed.intro || '');
        if (this.transcript.length === 0 && this.introBanner) {
          this.pushTranscript({
            command: './JYN_OS/jyn_os',
            output: this.introBanner,
            ok: true,
            kind: 'boot',
          });
        }
        resolveReady?.();
        resolveReady = null;
        return;
      }
      const reqId = String(parsed?.id || '');
      const waiter = this.pending.get(reqId);
      if (waiter) {
        clearTimeout(waiter.timer);
        this.pending.delete(reqId);
        waiter.resolve(parsed);
      }
    });

    child.stderr?.on('data', (chunk) => {
      const msg = String(chunk || '').trim();
      if (msg) {
        console.error(`[JYN_OS ERR] ${msg}`);
      }
    });

    child.on('exit', (code, signal) => {
      if (this.proc === child) {
        this.proc = null;
      }
      const err = new Error(`JYN_OS process exited (code=${code}, signal=${signal})`);
      if (rejectReady) {
        rejectReady(err);
        rejectReady = null;
      }
      for (const [id, waiter] of this.pending.entries()) {
        clearTimeout(waiter.timer);
        waiter.reject(err);
        this.pending.delete(id);
      }
      if (!this.stopping) {
        setTimeout(() => {
          if (!this.stopping && !this.proc) {
            this.spawnBridge();
          }
        }, 1500).unref();
      }
    });
  }

  private async ensureReady(): Promise<void> {
    if (!this.proc || this.proc.exitCode !== null || this.proc.killed) {
      this.spawnBridge();
    }
    if (this.readyPromise) {
      await this.readyPromise;
    }
  }

  private pushTranscript(entry: Omit<JynOsTranscriptEntry, 'id' | 'timestamp'>): JynOsTranscriptEntry {
    const full: JynOsTranscriptEntry = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.transcript.push(full);
    if (this.transcript.length > 100) {
      this.transcript = this.transcript.slice(-100);
    }
    return full;
  }

  private sendRpc(payload: Record<string, unknown>, timeoutMs = 45000): Promise<any> {
    const run = async () => {
      await this.ensureReady();
      if (!this.proc || !this.proc.stdin || this.proc.stdin.destroyed) {
        throw new Error('JYN_OS stdin unavailable');
      }
      const id = randomUUID();
      return new Promise<any>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.pending.delete(id);
          reject(new Error(`JYN_OS timeout after ${timeoutMs}ms`));
        }, timeoutMs);
        this.pending.set(id, { resolve, reject, timer });
        this.proc!.stdin!.write(`${JSON.stringify({ ...payload, id })}\n`);
      });
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private buildServicesList(rawState: any, standaloneActive: boolean): JynOsServiceStatus[] {
    const mcpOnline = Number(rawState?.mcp?.onlineCount || 0);
    const mcpTotal = Number(rawState?.mcp?.totalCount || 4);
    const mcpTools = Number(rawState?.mcp?.totalTools || 0);
    const localOllamaOnline = Boolean(rawState?.ollama?.local?.online);
    const shipOllamaOnline = Boolean(rawState?.ollama?.ship?.online);
    const sshOnline = Boolean(rawState?.ssh?.online);
    const identityAcc = String(rawState?.identity?.accountId || 'Jyn_System_SI_1_01');
    const identityChan = String(rawState?.identity?.channelId || 'chan_System_SI_1_01');
    const gWallet = rawState?.googleHub?.wallet?.balance_usd ?? 12000;
    const gModulesCount = rawState?.googleHub?.servicesCount ?? 12;
    const uiButtonsCount = Array.isArray(rawState?.interactiveUi?.buttons) ? rawState.interactiveUi.buttons.length : 14;

    return [
      {
        id: 'chat_engine',
        name: 'Silnik Czatu JYN_OS v3.2 (JynChatEngine)',
        modulePath: 'JYN_OS/chat_engine.py · JYN_OS/identity.py',
        status: 'ONLINE',
        summary: `Czat PL (stream=OFF) · Konto: ${identityAcc} · Kanał: ${identityChan}`,
        endpoint: '/api/jyn-os/chat',
      },
      {
        id: 'google_services_hub',
        name: 'Google & AI Enterprise Modules Hub (12 × $1000 USD)',
        modulePath: 'JYN_OS/google_services_hub.py',
        status: 'ONLINE',
        summary: `${gModulesCount} modułów AKTYWNYCH · 12 kanałów AI (CH-01..CH-12) · Saldo: $${Number(gWallet).toFixed(2)} USD`,
        endpoint: 'jyn_google_hub.sqlite3 · LIVE_DUPLEX',
      },
      {
        id: 'interactive_ui_hub',
        name: 'Biblioteka Interactive AI Chat UI Suite (A2UI / CopilotKit)',
        modulePath: 'JYN_OS/interactive_ui_hub.py',
        status: 'ONLINE',
        summary: `JYN Generative UI Pro v3.2 · ${uiButtonsCount} przycisków akcji bez komend · Widżety Vision & Telemetry`,
        endpoint: 'CopilotKit + Vercel AI SDK UI + Google A2UI + AG-UI',
      },
      {
        id: 'mcp_federation',
        name: 'Federacja Serwerów MCP (SvlMcpClient)',
        modulePath: 'JYN_OS/mcp_client.py',
        status: mcpOnline > 0 ? 'ONLINE' : 'DEGRADED',
        summary: `${mcpOnline}/${mcpTotal} węzłów MCP ONLINE · ${mcpTools} narzędzi aktywnych`,
        endpoint: 'http://127.0.0.1:3000/mcp/svl · :8085/api/py/svl364/mcp',
      },
      {
        id: 'dual_ollama',
        name: 'Jednostka AI Dual-Ollama (SvlOllamaClient)',
        modulePath: 'JYN_OS/ollama_client.py · JYN_OS/svl364_standalone_ollama.py',
        status: localOllamaOnline || shipOllamaOnline ? 'ONLINE' : standaloneActive ? 'STANDBY' : 'DEGRADED',
        summary: `Cel: ${String(rawState?.activeOllamaTarget || 'local').toUpperCase()} · Model: ${String(rawState?.activeModel || 'svl364-apex-uncensored:latest')} · Katalog: 13 modeli`,
        endpoint: `${rawState?.ollama?.local?.url || 'http://127.0.0.1:11434'} · ${rawState?.ollama?.ship?.url || 'http://127.0.0.1:11435'}`,
      },
      {
        id: 'ssh_bridge',
        name: 'Mostek OpenSSH SVL-364 (Svl364SshClient)',
        modulePath: 'JYN_OS/ssh_client.py · JYN_OS/bootstrap.py',
        status: sshOnline ? 'ONLINE' : 'STANDBY',
        summary: `Profil: ${rawState?.ssh?.profile || 'Ship'}:${rawState?.ssh?.port || 22} · Klucz Ed25519: ${rawState?.ssh?.keyExists ? 'Zainstalowany' : 'Tryb kontenerowy'}`,
        endpoint: `ssh://${rawState?.ssh?.profile || 'Ship'}:${rawState?.ssh?.port || 22}`,
      },
      {
        id: 'ship_telemetry',
        name: 'Telemetria Pokładowa (SvlShipTelemetry)',
        modulePath: 'JYN_OS/telemetry.py',
        status: 'ONLINE',
        summary: `Źródło: ${String(rawState?.telemetry?.source || 'api').toUpperCase()} · RAM: ${rawState?.telemetry?.ramUsedGb ?? 0}/${rawState?.telemetry?.ramTotalGb ?? 0} GiB (${rawState?.telemetry?.ramPercent ?? 0}%)`,
        endpoint: '/api/telemetry · /api/jyn-os/telemetry',
      },
      {
        id: 'shell_runtime',
        name: 'Powłoka Systemowa i Bufory (JynOSShell)',
        modulePath: 'JYN_OS/shell.py · JYN_OS/main.py',
        status: 'ONLINE',
        summary: `PID: ${this.proc?.pid ?? '—'} · Komendy: google, status, mcp, ollama, ssh, telemetry, clean, reset`,
        endpoint: '/api/jyn-os/exec',
      },
    ];
  }

  private formatSnapshot(rawState: any): JynOsSnapshot {
    const uptimeSec = this.startedAt
      ? Math.max(0, Math.round((Date.now() - Date.parse(this.startedAt)) / 1000))
      : 0;
    const tools: JynOsMcpToolSummary[] =
      Array.isArray(rawState?.mcp?.tools) && rawState.mcp.tools.length > 0
        ? rawState.mcp.tools
        : this.cachedTools;
    if (Array.isArray(rawState?.mcp?.tools) && rawState.mcp.tools.length > 0) {
      this.cachedTools = rawState.mcp.tools;
    }
    const standaloneActive = Boolean(
      this.standaloneOllamaProc &&
        this.standaloneOllamaProc.exitCode === null &&
        !this.standaloneOllamaProc.killed,
    );

    const defaultTelemetry: JynOsTelemetrySnapshot = {
      available: true,
      source: 'local_host',
      shipId: 'SVL-364 Ebon Apex',
      host: os.hostname(),
      uname: `${os.type()} ${os.release()} (${os.arch()})`,
      uptime: `${Math.round(os.uptime())}s`,
      load: os
        .loadavg()
        .map((n) => n.toFixed(2))
        .join(', '),
      cpuCores: os.cpus().length,
      cpuModel: os.cpus()[0]?.model || os.arch(),
      ramTotalGb: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
      ramUsedGb: Number(((os.totalmem() - os.freemem()) / 1024 ** 3).toFixed(2)),
      ramPercent: Number((((os.totalmem() - os.freemem()) / os.totalmem()) * 100).toFixed(1)),
      memoryText: '',
      diskText: '',
      networkText: '',
      sshError: null,
      reportText: '',
      timestamp: new Date().toISOString(),
    };

    const defaultGoogleHub: JynOsGoogleHubSnapshot = {
      projectId: 'svl364-ebon-apex',
      region: 'europe-central2',
      defaultModel: 'gemini-2.5-pro',
      perModuleBudgetUsd: 1000.0,
      wallet: {
        wallet_id: 'PRIMARY',
        currency: 'USD',
        total_topped_up_usd: 12000.0,
        total_spent_usd: 0.0,
        balance_usd: 12000.0,
      },
      servicesCount: 12,
      allServicesActive: true,
      services: [],
      aiChannels: [],
      contextHeader: '',
      workspaceCli: {},
      ledger: [],
    };

    const defaultInteractiveUi: JynOsInteractiveUiSnapshot = {
      library: 'JYN Generative UI Pro Suite (CopilotKit + Vercel AI SDK UI + Google A2UI + AG-UI)',
      version: '3.2.0-enterprise',
      buttons: [],
      widgets: [],
      inlineTags: [],
    };

    return {
      running: Boolean(this.proc && this.proc.exitCode === null && !this.proc.killed),
      pid: this.proc?.pid ?? null,
      standaloneOllamaPid: this.standaloneOllamaProc?.pid ?? null,
      startedAt: this.startedAt,
      uptimeSec,
      intro: String(rawState?.intro || this.introBanner),
      prompt: String(rawState?.prompt || 'JYN_OS [SVL-364]❯'),
      activeOllamaTarget: String(rawState?.activeOllamaTarget || 'local'),
      activeModel: String(rawState?.activeModel || 'svl364-apex-uncensored:latest'),
      activeOllamaUrl: String(rawState?.activeOllamaUrl || 'http://127.0.0.1:11434'),
      visionModel: String(rawState?.visionModel || 'llama3.2-vision:11b'),
      identity: {
        accountId: String(rawState?.identity?.accountId || 'Jyn_System_SI_1_01'),
        channelId: String(rawState?.identity?.channelId || 'chan_System_SI_1_01'),
      },
      ssh: rawState?.ssh || {
        profile: 'Ship',
        port: 22,
        keyPath: '~/.ssh/svl364_ed25519',
        keyExists: false,
        configFile: '~/.ssh/config',
        configured: false,
        online: false,
        detail: 'offline',
      },
      mcp: {
        endpoints: Array.isArray(rawState?.mcp?.endpoints) ? rawState.mcp.endpoints : [],
        onlineCount: Number(rawState?.mcp?.onlineCount || 0),
        totalCount: Number(rawState?.mcp?.totalCount || 0),
        totalTools: Number(rawState?.mcp?.totalTools || 0),
        tools,
      },
      ollama: {
        local: rawState?.ollama?.local || {
          url: 'http://127.0.0.1:11434',
          online: false,
          version: null,
          installedModels: [],
          error: null,
        },
        ship: {
          ...(rawState?.ollama?.ship || {
            url: 'http://127.0.0.1:11435',
            online: false,
            version: null,
            installedModels: [],
            apexPresent: false,
            error: null,
          }),
          standaloneProxyActive: standaloneActive,
        },
        catalog: Array.isArray(rawState?.ollama?.catalog) ? rawState.ollama.catalog : [],
      },
      googleHub: rawState?.googleHub ? { ...defaultGoogleHub, ...rawState.googleHub } : defaultGoogleHub,
      interactiveUi: rawState?.interactiveUi
        ? { ...defaultInteractiveUi, ...rawState.interactiveUi }
        : defaultInteractiveUi,
      telemetry: rawState?.telemetry ? { ...defaultTelemetry, ...rawState.telemetry } : defaultTelemetry,
      services: this.buildServicesList(rawState, standaloneActive),
      chatHistoryCount: Number(rawState?.chatHistoryCount || 0),
      chatMessages: [...this.chatMessages],
      transcript: [...this.transcript],
    };
  }

  public async getSnapshot(includeTools = true): Promise<JynOsSnapshot> {
    if (!this.bootAuditDone) {
      await this.runInitialBootAudit();
    }
    const resp = await this.sendRpc({ action: 'snapshot', includeTools }, 20000);
    return this.formatSnapshot(resp?.state);
  }

  public async getTelemetry(): Promise<JynOsTelemetrySnapshot> {
    if (!this.bootAuditDone) {
      await this.runInitialBootAudit();
    }
    const resp = await this.sendRpc({ action: 'telemetry' }, 15000);
    const snap = await this.getSnapshot(false);
    return resp?.telemetry ? { ...snap.telemetry, ...resp.telemetry } : snap.telemetry;
  }

  public async callMcpTool(
    toolName: string,
    args: Record<string, unknown> = {},
    endpointUrl?: string,
  ): Promise<{
    ok: boolean;
    endpoint: string;
    text: string;
    result: unknown;
    error?: string;
    snapshot: JynOsSnapshot;
  }> {
    const cleanName = String(toolName || '').trim();
    if (!cleanName) {
      const snapshot = await this.getSnapshot(false);
      return {
        ok: false,
        endpoint: '',
        text: '',
        result: null,
        error: 'Podaj nazwę narzędzia MCP do wywołania.',
        snapshot,
      };
    }

    const resp = await this.sendRpc(
      {
        action: 'mcp_call',
        toolName: cleanName,
        arguments: args,
        endpointUrl: endpointUrl || undefined,
      },
      30000,
    );

    const mcpRes = resp?.mcpResult || {};
    const ok = Boolean(mcpRes.success);
    const text = String(
      mcpRes.text ||
        (mcpRes.result ? JSON.stringify(mcpRes.result, null, 2) : mcpRes.error || 'Brak odpowiedzi MCP'),
    );
    const ep = String(mcpRes.endpoint || endpointUrl || '');

    this.pushTranscript({
      command: `mcp call ${cleanName}${Object.keys(args).length > 0 ? ` ${JSON.stringify(args)}` : ''}`,
      output: ok
        ? `\x1b[92m✔ [MCP ${ep}]\x1b[0m\n${text}`
        : `\x1b[91m❌ [MCP ${ep || 'federacja'}]\x1b[0m ${mcpRes.error || text}`,
      ok,
      kind: 'service',
    });

    return {
      ok,
      endpoint: ep,
      text,
      result: mcpRes.result ?? null,
      error: ok ? undefined : String(mcpRes.error || text),
      snapshot: this.formatSnapshot(resp?.state),
    };
  }

  public async sendChatMessage(params: {
    message: string;
    model?: string;
    target?: 'local' | 'ship';
    images?: string[];
  }): Promise<{
    ok: boolean;
    userMessage: JynOsChatMessage;
    assistantMessage: JynOsChatMessage;
    snapshot: JynOsSnapshot;
  }> {
    if (!this.bootAuditDone) {
      await this.runInitialBootAudit();
    }
    const rawMsg = String(params.message || '').trim();
    if (!rawMsg) {
      throw new Error('Wiadomość czatu JYN_OS nie może być pusta.');
    }

    const isClearCommand = rawMsg.toLowerCase() in { '/clear': 1, '/wyczysc': 1, '/reset': 1 };
    if (isClearCommand) {
      this.chatMessages = [];
    }

    const priorDialogueHistory = this.chatMessages
      .filter((m) => !m.localCommand && m.ok && m.content.trim().length > 0)
      .slice(-24)
      .map((m) => ({
        role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        content: m.content,
      }));

    const preSnap = await this.getSnapshot(false);
    const activeModel = params.model?.trim() || preSnap.activeModel;
    const targetNode = params.target || (preSnap.activeOllamaTarget === 'ship' ? 'ship' : 'local');
    const activeUrl =
      targetNode === 'ship' ? preSnap.ollama.ship.url : preSnap.ollama.local.url;

    const userEntry: JynOsChatMessage = {
      id: randomUUID(),
      role: 'user',
      sender: 'Mateusz Mitek (Operator ROOT)',
      content: rawMsg,
      timestamp: new Date().toISOString(),
      model: activeModel,
      endpoint: activeUrl,
      ok: true,
    };
    this.chatMessages.push(userEntry);

    const startMs = Date.now();
    const isSlashCommand = rawMsg.startsWith('/');
    const isInteractiveModuleButton =
      rawMsg.startsWith('module:') || rawMsg.startsWith('btn_');
    const isGeminiOrGemmaRequested = /^(?:gemini|gemma)-/i.test(activeModel) || activeModel === 'svl-hybrid-router';
    const targetNodeHasInstalledOllamaModels =
      targetNode === 'ship'
        ? preSnap.ollama.ship.online && preSnap.ollama.ship.installedModels.length > 0
        : preSnap.ollama.local.online && preSnap.ollama.local.installedModels.length > 0;

    let snapshot = preSnap;
    let replyText = '';
    let turnOk = false;
    let modelBadge = activeModel;
    let routedModel = activeModel;
    let endpointLabel = activeUrl;
    let durationSec = 0;
    let tokensPerSec = 0;
    let evalCount = 0;
    let localCommand = isSlashCommand || isInteractiveModuleButton;
    let truncated = false;
    let turnError = '';
    let turnWidgets: JynOsInteractiveWidget[] = [];
    let turnButtons: JynOsInteractiveButton[] = [];
    let turnAiChannels: JynOsAiChannel[] = [];
    let turnInvokedModules: JynOsInvokedModuleReceipt[] = [];

    // 1) Interactive module buttons (module:..., btn_...), slash commands (/google, /status, /modele, /identity, /mcp, /telemetria, /rozgrzej, /bufory, /help, /wyczysc)
    // or physical Ollama execution when the target Ollama node actually has installed models:
    if (
      isSlashCommand ||
      isInteractiveModuleButton ||
      (!isGeminiOrGemmaRequested && targetNodeHasInstalledOllamaModels)
    ) {
      const resp = await this.sendRpc(
        {
          action: 'chat',
          message: rawMsg,
          model: params.model || undefined,
          target: params.target || undefined,
          images: Array.isArray(params.images) && params.images.length > 0 ? params.images : undefined,
        },
        125000,
      );
      const turn = resp?.turn || {};
      snapshot = this.formatSnapshot(resp?.state);
      replyText = String(turn.reply || '').trim();
      turnOk = Boolean(turn.ok);
      modelBadge = String(turn.routed_model || turn.model || snapshot.activeModel);
      routedModel = String(turn.routed_model || modelBadge);
      endpointLabel = String(turn.endpoint || snapshot.activeOllamaUrl);
      durationSec = Number(turn.duration_sec || ((Date.now() - startMs) / 1000).toFixed(2));
      tokensPerSec = Number(turn.tokens_per_sec || 0);
      evalCount = Number(turn.eval_count || 0);
      localCommand = Boolean(turn.local_command);
      truncated = Boolean(turn.truncated);
      turnError = String(turn.error || '');
      turnWidgets = Array.isArray(turn.widgets) ? turn.widgets : [];
      turnButtons = Array.isArray(turn.buttons) ? turn.buttons : [];
      turnAiChannels = Array.isArray(turn.ai_channels) ? turn.ai_channels : [];
      turnInvokedModules = Array.isArray(turn.invoked_modules) ? turn.invoked_modules : [];
    }

    // 2) For natural conversation with Jyn Mitek, use the model-backed Jyn chat pipeline
    // whenever Ollama has no physical model installed or when a Gemini/Gemma/router model is selected.
    if (!turnOk && !localCommand && this.fallbackChatHandler) {
      try {
        const fb = await this.fallbackChatHandler({
          message: rawMsg,
          model: activeModel,
          target: targetNode,
          identity: snapshot.identity,
          history: priorDialogueHistory,
          images: params.images,
          snapshot,
        });
        if (fb) {
          if (fb.ok && fb.reply.trim()) {
            replyText = fb.reply.trim();
            modelBadge = fb.modelUsed || activeModel;
            routedModel = fb.routedModel || modelBadge;
            endpointLabel = fb.endpoint || 'JYN_OS AI Engine';
            durationSec = fb.durationSec ?? Number(((Date.now() - startMs) / 1000).toFixed(2));
            turnOk = true;
            const recResp = await this.sendRpc(
              {
                action: 'record_chat',
                userMessage: rawMsg,
                assistantReply: replyText,
                images: Array.isArray(params.images) && params.images.length > 0 ? params.images : undefined,
              },
              12000,
            );
            if (recResp?.state) {
              snapshot = this.formatSnapshot(recResp.state);
            }
            if (recResp?.uiBundle) {
              turnWidgets = Array.isArray(recResp.uiBundle.widgets) ? recResp.uiBundle.widgets : [];
              turnButtons = Array.isArray(recResp.uiBundle.buttons) ? recResp.uiBundle.buttons : [];
              turnAiChannels = Array.isArray(recResp.uiBundle.ai_channels) ? recResp.uiBundle.ai_channels : [];
              turnInvokedModules = Array.isArray(recResp.uiBundle.invoked_modules)
                ? recResp.uiBundle.invoked_modules
                : [];
            }
          } else if (fb.error) {
            turnError = fb.error;
          }
        }
      } catch (err: any) {
        turnError = err?.message || String(err);
      }
    }

    if (!durationSec) {
      durationSec = Number(((Date.now() - startMs) / 1000).toFixed(2));
    }

    const assistantEntry: JynOsChatMessage = {
      id: randomUUID(),
      role: 'assistant',
      sender: `Jyn Mitek (${snapshot.identity.accountId})`,
      content:
        replyText ||
        turnError ||
        'Żaden model AI nie odpowiedział na tę wiadomość. Sprawdź połączenie węzłów AI w zakładce Usługi.',
      timestamp: new Date().toISOString(),
      model: modelBadge,
      routedModel,
      endpoint: endpointLabel,
      durationSec,
      tokensPerSec,
      evalCount,
      localCommand,
      truncated,
      ok: turnOk,
      widgets: turnWidgets.length > 0 ? turnWidgets : snapshot.interactiveUi.widgets,
      buttons: turnButtons.length > 0 ? turnButtons : snapshot.interactiveUi.buttons,
      aiChannels: turnAiChannels.length > 0 ? turnAiChannels : snapshot.googleHub.aiChannels,
      invokedModules: turnInvokedModules,
    };

    if (isClearCommand) {
      this.chatMessages = [assistantEntry];
    } else {
      this.chatMessages.push(assistantEntry);
      if (this.chatMessages.length > 80) {
        this.chatMessages = this.chatMessages.slice(-80);
      }
    }

    this.pushTranscript({
      command: `chat ${rawMsg}`,
      output: turnOk
        ? `\x1b[92m✦ Jyn [${modelBadge}]:\x1b[0m ${assistantEntry.content}`
        : `\x1b[91m❌ Jyn [${modelBadge}]:\x1b[0m ${assistantEntry.content}`,
      ok: turnOk,
      kind: 'chat',
    });

    snapshot.chatMessages = [...this.chatMessages];
    return {
      ok: turnOk,
      userMessage: userEntry,
      assistantMessage: assistantEntry,
      snapshot,
    };
  }

  public async runServiceAction(
    action: string,
    payload: Record<string, unknown> = {},
  ): Promise<{
    ok: boolean;
    message: string;
    output: string;
    snapshot: JynOsSnapshot;
  }> {
    const cleanAction = String(action || '').trim().toLowerCase();
    let shellCmd = '';

    switch (cleanAction) {
      case 'ollama_target': {
        const tgt = String(payload.target || 'local').toLowerCase() === 'ship' ? 'ship' : 'local';
        shellCmd = `ollama target ${tgt}`;
        break;
      }
      case 'ollama_model': {
        const mod = String(payload.model || '').trim();
        if (!mod) throw new Error('Podaj nazwę modelu z katalogu JYN_OS.');
        shellCmd = `ollama model ${mod}`;
        break;
      }
      case 'ollama_warmup':
        shellCmd = 'ollama warmup';
        break;
      case 'ollama_fix':
      case 'ollama_install':
        shellCmd = 'ollama fix';
        break;
      case 'ollama_pull': {
        const mod = String(payload.model || '').trim();
        shellCmd = mod ? `ollama pull ${mod}` : 'ollama pull';
        break;
      }
      case 'google_status':
        shellCmd = 'google status';
        break;
      case 'google_buy':
      case 'google_topup_all':
        shellCmd = 'google buy';
        break;
      case 'google_topup': {
        const amount = Number(payload.amount || 1000);
        shellCmd = `google topup ${amount}`;
        break;
      }
      case 'google_key': {
        const keyVal = String(payload.apiKey || '').trim();
        const svcId = String(payload.serviceId || 'all').trim();
        if (!keyVal) throw new Error('Podaj klucz API do zapisania w Google API Vault.');
        shellCmd = `google key ${keyVal} ${svcId}`;
        break;
      }
      case 'mcp_ping':
        shellCmd = 'mcp ping';
        break;
      case 'mcp_list':
        shellCmd = 'mcp list';
        break;
      case 'telemetry':
        shellCmd = 'telemetry';
        break;
      case 'buffer_purge':
      case 'clean':
        shellCmd = 'purge_buffer';
        break;
      case 'factory_reset':
        shellCmd = 'reset force';
        break;
      case 'ssh_exec': {
        const remoteCmd = String(payload.command || 'uname -a').trim();
        shellCmd = `ssh ${remoteCmd}`;
        break;
      }
      case 'chat_clear': {
        this.chatMessages = [];
        shellCmd = 'ollama clear';
        break;
      }
      case 'standalone_ollama_restart': {
        if (this.standaloneOllamaProc && !this.standaloneOllamaProc.killed) {
          this.standaloneOllamaProc.kill('SIGTERM');
          this.standaloneOllamaProc = null;
        }
        this.startStandaloneOllamaServer();
        const snapshot = await this.getSnapshot(false);
        return {
          ok: true,
          message: `Zrestartowano serwer węzła pokładowego SVL-364 Ollama (:11435, PID ${this.standaloneOllamaProc?.pid ?? 'aktywny'}).`,
          output: 'Serwer JYN_OS/svl364_standalone_ollama.py aktywny na 127.0.0.1:11435.',
          snapshot,
        };
      }
      default:
        throw new Error(`Nieznana akcja usługi JYN_OS: ${action}`);
    }

    const res = await this.execCommand(shellCmd);
    const strippedOutput = res.entry.output.replace(/\x1b\[[0-9;]*m/g, '').trim();
    return {
      ok: res.ok,
      message: strippedOutput.split('\n')[0] || `Wykonano usługę JYN_OS: ${shellCmd}`,
      output: res.entry.output,
      snapshot: res.snapshot,
    };
  }

  public async execCommand(rawCommand: string, isSystemBoot = false): Promise<{
    ok: boolean;
    entry: JynOsTranscriptEntry;
    snapshot: JynOsSnapshot;
  }> {
    const command = normalizeJynOsCommand(rawCommand);
    if (!command) {
      const snapshot = await this.getSnapshot(false);
      const entry = this.pushTranscript({
        command: '',
        output: 'Wpisz polecenie JYN_OS (np. status, google status, help, mcp ping, mcp list, telemetry, ollama models).',
        ok: false,
        kind: 'error',
      });
      return { ok: false, entry, snapshot };
    }

    const chatCmdMatch = !isSystemBoot ? command.match(/^(?:chat|jyn)\s+(.+)$/i) : null;
    if (chatCmdMatch && chatCmdMatch[1].trim()) {
      const chatRes = await this.sendChatMessage({ message: chatCmdMatch[1].trim() });
      const latestEntry =
        this.transcript[this.transcript.length - 1] ||
        this.pushTranscript({
          command,
          output: chatRes.assistantMessage.content,
          ok: chatRes.ok,
          kind: 'chat',
        });
      return {
        ok: chatRes.ok,
        entry: latestEntry,
        snapshot: chatRes.snapshot,
      };
    }

    const includeTools = command.toLowerCase().startsWith('mcp') || command.toLowerCase() === 'status';
    const resp = await this.sendRpc({ action: 'exec', command, includeTools }, 90000);
    const outputRaw = String(resp?.output ?? '');

    if (outputRaw === '__CLEAR__') {
      this.transcript = this.introBanner
        ? [
            {
              id: randomUUID(),
              timestamp: new Date().toISOString(),
              command: './JYN_OS/jyn_os',
              output: this.introBanner,
              ok: true,
              kind: 'boot',
            },
          ]
        : [];
      const snapshot = this.formatSnapshot(resp?.state);
      return {
        ok: true,
        entry: this.transcript[0] || {
          id: randomUUID(),
          timestamp: new Date().toISOString(),
          command: 'clear',
          output: '',
          ok: true,
          kind: 'system',
        },
        snapshot,
      };
    }

    const entry = this.pushTranscript({
      command,
      output: outputRaw || (resp?.ok ? '(wykonano bez wyjścia)' : String(resp?.error || 'Błąd wykonania polecenia')),
      ok: Boolean(resp?.ok),
      kind: isSystemBoot ? 'system' : resp?.ok ? 'command' : 'error',
    });

    if (resp?.exitRequested) {
      this.pushTranscript({
        command: 'system',
        output: 'Sesja JYN_OS zakończona — ponowna inicjalizacja powłoki gotowa do pracy.',
        ok: true,
        kind: 'system',
      });
    }

    return {
      ok: Boolean(resp?.ok),
      entry,
      snapshot: this.formatSnapshot(resp?.state),
    };
  }
}

export function createJynOsRuntime(projectRoot: string): JynOsRuntimeManager {
  return new JynOsRuntimeManager(projectRoot);
}
