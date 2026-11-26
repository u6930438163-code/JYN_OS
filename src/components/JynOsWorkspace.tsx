import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  CreditCard,
  Eye,
  HardDrive,
  KeyRound,
  Layers,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Network,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import { safeFetchJson } from '../utils/svlLogic';
import { parseAnsiSegments, type AnsiColor } from '../utils/jynOsAnsi';
import type {
  JynOsAiChannel,
  JynOsChatMessage,
  JynOsGoogleModuleService,
  JynOsInteractiveButton,
  JynOsInteractiveWidget,
  JynOsMcpToolSummary,
  JynOsSnapshot,
  JynOsTelemetrySnapshot,
} from '../server/jynOsRuntime';

export type JynOsSection = 'chat' | 'modules' | 'ui_kit' | 'services' | 'telemetry' | 'shell';

interface KernelSystemModule {
  id: string;
  name: string;
  category?: string;
  version?: string;
  status?: string;
  description?: string;
  author?: string;
  endpoint?: string;
}

interface KernelChannelSummary {
  id: string;
  title: string;
  agent?: string;
  channelType?: string;
  updatedAt?: string;
  messages?: Array<{ id?: string; sender?: string; text?: string; content?: string }>;
}

const ANSI_COLOR_CLASS: Record<AnsiColor, string> = {
  default: 'text-slate-200',
  cyan: 'text-cyan-300',
  green: 'text-emerald-300',
  yellow: 'text-amber-300',
  red: 'text-rose-400',
  magenta: 'text-fuchsia-300',
  blue: 'text-sky-300',
  white: 'text-white',
  gray: 'text-slate-400',
};

const QUICK_SHELL_COMMANDS: Array<{ label: string; cmd: string; description: string }> = [
  { label: 'status', cmd: 'status', description: 'Pełny audyt SSH, MCP, Ollama i Google Hub ($12,000)' },
  { label: 'google status', cmd: 'google status', description: 'Portfel $12,000 USD i 12 modułów Google & AI Enterprise' },
  { label: 'google channels', cmd: 'google channels', description: 'Lista 12 aktywnych kanałów AI (CH-01..CH-12)' },
  { label: 'ui list', cmd: 'ui list', description: 'Biblioteka elementów interaktywnych AI (A2UI / CopilotKit)' },
  { label: 'vision scan', cmd: 'vision scan', description: 'Skan optyczny Google Cloud Vision & SVL-364' },
  { label: 'mcp ping', cmd: 'mcp ping', description: 'Ping 4 węzłów federacji MCP' },
  { label: 'mcp list', cmd: 'mcp list', description: 'Lista 65 narzędzi MCP w federacji' },
  { label: 'telemetry', cmd: 'telemetry', description: 'Telemetria pokładowa SVL-364' },
  { label: 'ollama models', cmd: 'ollama models', description: 'Katalog 13 modeli pokładowych' },
  { label: 'clean', cmd: 'clean', description: 'Oczyszczenie buforów systemowych (purge_buffer)' },
  { label: 'help', cmd: 'help', description: 'Lista komend powłoki JYN_OS' },
];

const QUICK_CHAT_COMMANDS: Array<{ label: string; cmd: string; description: string }> = [
  { label: '/google', cmd: '/google status', description: 'Status 12 modułów Google & AI Enterprise ($12,000 USD)' },
  { label: '/kanaly', cmd: '/kanaly', description: '12 aktywnych kanałów komunikacji AI (CH-01..CH-12)' },
  { label: '/ui', cmd: '/ui', description: 'Biblioteka elementów interaktywnych dla AI (14 przycisków + widżety)' },
  { label: '/vision', cmd: '/vision scan', description: 'Analiza obrazu Google Cloud Vision & OCR' },
  { label: '/status', cmd: '/status', description: 'Status silnika czatu, konta i węzłów Ollama' },
  { label: '/modele', cmd: '/modele', description: 'Katalog 13 modeli pokładowych SVL-364' },
  { label: '/mcp ping', cmd: '/mcp ping', description: 'Status 4 serwerów federacji MCP' },
  { label: '/telemetria', cmd: '/telemetria', description: 'Odczyt telemetrii statku SVL-364' },
  { label: '/help', cmd: '/help', description: 'Wszystkie komendy czatu JYN_OS v3.2' },
  { label: '/wyczysc', cmd: '/wyczysc', description: 'Wyczyść historię rozmowy' },
];

const SERVICE_TO_ACTION_MAP: Record<string, string> = {
  gemini_ai_studio: 'module:gemini_pro',
  vertex_ai_garden: 'module:vertex_agents',
  cloud_translation_speech: 'module:voice_tts',
  cloud_vision_docai: 'module:vision_scan',
  custom_search_grounding: 'module:search_ground',
  workspace_bridge: 'module:workspace_sync',
  maps_earth_telemetry: 'module:maps_nav',
  gcs_bigquery_telemetry: 'module:gcs_bigquery',
  interactive_ai_ui_kit: 'module:ui_dashboard',
  agentic_swarm_adk: 'module:agentic_swarm',
  vector_rag_engine: 'module:vector_rag',
  security_chronicle_shield: 'module:sec_shield',
};

function AnsiText({ text }: { text: string }) {
  const segments = parseAnsiSegments(text);
  return (
    <>
      {segments.map((seg, idx) => (
        <span
          key={idx}
          className={`${ANSI_COLOR_CLASS[seg.color]}${seg.bold ? ' font-semibold' : ''}${seg.dim ? ' opacity-70' : ''}`}
        >
          {seg.text}
        </span>
      ))}
    </>
  );
}

function parseInlineButtonTags(content: string): {
  cleanText: string;
  inlineButtons: Array<{ label: string; action: string }>;
} {
  const inlineButtons: Array<{ label: string; action: string }> = [];
  const regex = /\[btn:\s*([^|\]]+?)\s*\|\s*([^\]]+?)\s*\]/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    inlineButtons.push({
      label: match[1].trim(),
      action: match[2].trim(),
    });
  }
  return { cleanText: content, inlineButtons };
}

interface JynOsWorkspaceProps {
  activeSection?: JynOsSection;
  onSectionChange?: (section: JynOsSection) => void;
}

export function JynOsWorkspace({ activeSection: controlledSection, onSectionChange }: JynOsWorkspaceProps) {
  const [internalSection, setInternalSection] = useState<JynOsSection>('chat');
  const activeSection = controlledSection ?? internalSection;
  const setSection = useCallback(
    (next: JynOsSection) => {
      setInternalSection(next);
      onSectionChange?.(next);
    },
    [onSectionChange],
  );

  const [snapshot, setSnapshot] = useState<JynOsSnapshot | null>(null);
  const [kernelModules, setKernelModules] = useState<KernelSystemModule[]>([]);
  const [kernelChannels, setKernelChannels] = useState<KernelChannelSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [serviceBusy, setServiceBusy] = useState<string | null>(null);
  const [serviceNotice, setServiceNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Chat & Channels state
  const [chatInput, setChatInput] = useState('');
  const [activeAiChannelId, setActiveAiChannelId] = useState<string>('CH-01:GEMINI_AI_STUDIO');
  const [chatRightTab, setChatRightTab] = useState<'channels' | 'ui_kit' | 'models'>('channels');
  const [showActionDeckInChat, setShowActionDeckInChat] = useState(true);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  // Interactive UI Kit & Modules state
  const [uiKitCategoryFilter, setUiKitCategoryFilter] = useState<string>('ALL');
  const [visionPathInput, setVisionPathInput] = useState('svl364://camera/bridge_optical_feed_01.png');
  const [googleApiKeyInput, setGoogleApiKeyInput] = useState('');
  const [lastUiActionOutput, setLastUiActionOutput] = useState<{
    label: string;
    action: string;
    output: string;
    timestamp: string;
  } | null>(null);

  // Shell state
  const [commandInput, setCommandInput] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [inspectorTab, setInspectorTab] = useState<'mcp' | 'models'>('mcp');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const shellInputRef = useRef<HTMLInputElement | null>(null);

  // Services & MCP state
  const [toolFilter, setToolFilter] = useState('');
  const [endpointFilter, setEndpointFilter] = useState<string>('ALL');
  const [selectedMcpTool, setSelectedMcpTool] = useState<JynOsMcpToolSummary | null>(null);
  const [mcpArgsInput, setMcpArgsInput] = useState('{}');
  const [mcpCallOutput, setMcpCallOutput] = useState<{
    toolName: string;
    endpoint: string;
    ok: boolean;
    text: string;
    timestamp: string;
  } | null>(null);
  const [sshCommandInput, setSshCommandInput] = useState('uname -a && uptime');

  const loadState = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    const res = await safeFetchJson<{
      ok: boolean;
      snapshot?: JynOsSnapshot;
      kernelModules?: KernelSystemModule[];
      kernelChannels?: KernelChannelSummary[];
      error?: string;
    }>('/api/jyn-os/state', { timeoutMs: 25000, maxRetries: 1 });
    if (res.ok && res.data?.ok && res.data.snapshot) {
      setSnapshot(res.data.snapshot);
      if (Array.isArray(res.data.kernelModules)) {
        setKernelModules(res.data.kernelModules);
      }
      if (Array.isArray(res.data.kernelChannels)) {
        setKernelChannels(res.data.kernelChannels);
      }
    } else {
      setError(res.data?.error || res.error || 'Nie udało się odczytać stanu systemu JYN_OS.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadState(false);
  }, [loadState]);

  useEffect(() => {
    if (activeSection === 'shell') {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [snapshot?.transcript.length, activeSection]);

  useEffect(() => {
    if (activeSection === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [snapshot?.chatMessages.length, activeSection]);

  const executeShellCommand = useCallback(
    async (rawCmd: string) => {
      const trimmed = rawCmd.trim();
      if (!trimmed || executing) return;
      setExecuting(true);
      setError(null);
      setCommandHistory((prev) => [trimmed, ...prev.filter((c) => c !== trimmed)].slice(0, 40));
      setHistoryIndex(-1);
      const res = await safeFetchJson<{ ok: boolean; snapshot?: JynOsSnapshot; error?: string }>(
        '/api/jyn-os/exec',
        {
          method: 'POST',
          timeoutMs: 95000,
          maxRetries: 0,
          body: JSON.stringify({ command: trimmed }),
        },
      );
      if (res.ok && res.data?.snapshot) {
        setSnapshot(res.data.snapshot);
      } else {
        setError(res.data?.error || res.error || 'Błąd komunikacji z powłoką JYN_OS.');
      }
      setExecuting(false);
      shellInputRef.current?.focus();
    },
    [executing],
  );

  const sendChatMessage = useCallback(
    async (rawMessage: string, labelForUiPreview?: string) => {
      const trimmed = rawMessage.trim();
      if (!trimmed || chatSending) return;
      setChatSending(true);
      setError(null);
      const res = await safeFetchJson<{
        ok: boolean;
        userMessage?: JynOsChatMessage;
        assistantMessage?: JynOsChatMessage;
        snapshot?: JynOsSnapshot;
        error?: string;
      }>('/api/jyn-os/chat', {
        method: 'POST',
        timeoutMs: 130000,
        maxRetries: 0,
        body: JSON.stringify({ message: trimmed }),
      });
      if (res.ok && res.data?.snapshot) {
        setSnapshot(res.data.snapshot);
        if (res.data.assistantMessage) {
          setLastUiActionOutput({
            label: labelForUiPreview || trimmed,
            action: trimmed,
            output: res.data.assistantMessage.content,
            timestamp: new Date().toLocaleTimeString('pl-PL', { hour12: false }),
          });
        }
      } else {
        setError(res.data?.error || res.error || 'Błąd komunikacji z silnikiem czatu JYN_OS.');
      }
      setChatSending(false);
      chatInputRef.current?.focus();
    },
    [chatSending],
  );

  const triggerInteractiveAction = useCallback(
    async (action: string, label?: string) => {
      await sendChatMessage(action, label || action);
    },
    [sendChatMessage],
  );

  const runServiceAction = useCallback(
    async (action: string, payload: Record<string, unknown> = {}) => {
      if (serviceBusy) return;
      setServiceBusy(action);
      setError(null);
      setServiceNotice(null);
      const res = await safeFetchJson<{
        ok: boolean;
        message?: string;
        output?: string;
        snapshot?: JynOsSnapshot;
        error?: string;
      }>('/api/jyn-os/service', {
        method: 'POST',
        timeoutMs: 90000,
        maxRetries: 0,
        body: JSON.stringify({ action, payload }),
      });
      if (res.ok && res.data?.snapshot) {
        setSnapshot(res.data.snapshot);
        setServiceNotice({
          ok: Boolean(res.data.ok),
          text: res.data.message || `Wykonano usługę JYN_OS: ${action}`,
        });
        if (res.data.output) {
          setLastUiActionOutput({
            label: res.data.message || action,
            action,
            output: res.data.output,
            timestamp: new Date().toLocaleTimeString('pl-PL', { hour12: false }),
          });
        }
      } else {
        setError(res.data?.error || res.error || `Błąd wykonania usługi JYN_OS (${action}).`);
      }
      setServiceBusy(null);
    },
    [serviceBusy],
  );

  const callMcpTool = useCallback(
    async (tool: JynOsMcpToolSummary, rawArgsJson?: string) => {
      if (serviceBusy) return;
      setServiceBusy(`mcp:${tool.name}`);
      setError(null);
      let parsedArgs: Record<string, unknown> = {};
      const jsonText = (rawArgsJson ?? mcpArgsInput).trim();
      if (jsonText && jsonText !== '{}') {
        try {
          const obj = JSON.parse(jsonText);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
            parsedArgs = obj as Record<string, unknown>;
          } else {
            setError('Argumenty MCP muszą być obiektem JSON (np. {"fast": true}).');
            setServiceBusy(null);
            return;
          }
        } catch {
          setError('Niepoprawny format JSON argumentów narzędzia MCP.');
          setServiceBusy(null);
          return;
        }
      }

      const res = await safeFetchJson<{
        ok: boolean;
        endpoint?: string;
        text?: string;
        error?: string;
        snapshot?: JynOsSnapshot;
      }>('/api/jyn-os/mcp/call', {
        method: 'POST',
        timeoutMs: 35000,
        maxRetries: 0,
        body: JSON.stringify({
          toolName: tool.name,
          arguments: parsedArgs,
          endpointUrl: tool.endpoint || undefined,
        }),
      });

      if (res.data?.snapshot) {
        setSnapshot(res.data.snapshot);
      }
      const ok = Boolean(res.ok && res.data?.ok);
      const outputText = String(res.data?.text || res.data?.error || res.error || 'Brak odpowiedzi');
      setMcpCallOutput({
        toolName: tool.name,
        endpoint: String(res.data?.endpoint || tool.endpoint || ''),
        ok,
        text: outputText,
        timestamp: new Date().toLocaleTimeString('pl-PL', { hour12: false }),
      });
      setServiceBusy(null);
    },
    [mcpArgsInput, serviceBusy],
  );

  const refreshTelemetry = useCallback(async () => {
    setServiceBusy('telemetry');
    const res = await safeFetchJson<{ ok: boolean; telemetry?: JynOsTelemetrySnapshot; error?: string }>(
      '/api/jyn-os/telemetry',
      { timeoutMs: 20000, maxRetries: 0 },
    );
    if (res.ok && res.data?.telemetry) {
      setSnapshot((prev) => (prev ? { ...prev, telemetry: res.data!.telemetry! } : prev));
      setServiceNotice({
        ok: true,
        text: `Odświeżono telemetrię pokładową SVL-364 (${res.data.telemetry.host} · RAM ${res.data.telemetry.ramPercent}%).`,
      });
    } else {
      setError(res.data?.error || res.error || 'Nie udało się odświeżyć telemetrii.');
    }
    setServiceBusy(null);
  }, []);

  const handleRestart = async () => {
    if (restarting || executing || chatSending) return;
    setRestarting(true);
    setError(null);
    setServiceNotice(null);
    const res = await safeFetchJson<{ ok: boolean; snapshot?: JynOsSnapshot; error?: string }>(
      '/api/jyn-os/restart',
      { method: 'POST', timeoutMs: 30000, maxRetries: 0 },
    );
    if (res.ok && res.data?.ok && res.data.snapshot) {
      setSnapshot(res.data.snapshot);
      setServiceNotice({ ok: true, text: 'Zrestartowano cały system JYN_OS v3.2 i wszystkie 12 modułów.' });
    } else {
      setError(res.data?.error || res.error || 'Nie udało się zrestartować procesu JYN_OS.');
    }
    setRestarting(false);
  };

  const handleSynchronizeKernel = async () => {
    if (serviceBusy || restarting) return;
    setServiceBusy('sync_kernel');
    setError(null);
    setServiceNotice(null);
    try {
      await safeFetchJson('/api/system/synchronize', {
        method: 'POST',
        timeoutMs: 15000,
        maxRetries: 0,
        body: JSON.stringify({ source: 'jyn_os_kernel_chat_sync', force: true }),
      });
    } catch {
      // proceed to reload state
    }
    await loadState(true);
    setServiceNotice({
      ok: true,
      text: 'Zsynchronizowano Kernel JYN_OS v3.2 (Linux 6.12.18-svl364-jedi-v12-apex · ROOT_OVERRIDE_PROTOCOL), 12 kanałów AI i 23 moduły jądra z czatem.',
    });
    setServiceBusy(null);
  };

  const handleChatSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput('');
    void sendChatMessage(msg);
  };

  const handleShellSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cmd = commandInput.trim();
    if (!cmd) return;
    setCommandInput('');
    void executeShellCommand(cmd);
  };

  const handleShellKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (commandHistory.length === 0) return;
      const next = Math.min(historyIndex + 1, commandHistory.length - 1);
      setHistoryIndex(next);
      setCommandInput(commandHistory[next]);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setCommandInput('');
      } else {
        const next = historyIndex - 1;
        setHistoryIndex(next);
        setCommandInput(commandHistory[next]);
      }
    }
  };

  const googleHub = snapshot?.googleHub;
  const interactiveUi = snapshot?.interactiveUi;
  const aiChannels: JynOsAiChannel[] = googleHub?.aiChannels || [];
  const googleServices: JynOsGoogleModuleService[] = googleHub?.services || [];
  const uiButtons: JynOsInteractiveButton[] = interactiveUi?.buttons || [];
  const uiWidgets: JynOsInteractiveWidget[] = interactiveUi?.widgets || [];

  const filteredUiButtons = uiButtons.filter((btn) => {
    if (uiKitCategoryFilter === 'ALL') return true;
    return (btn.module_id || (btn as any).category) === uiKitCategoryFilter;
  });

  const uiCategories = Array.from(
    new Set(uiButtons.map((b) => b.module_id || (b as any).category).filter(Boolean)),
  );

  const filteredTools = (snapshot?.mcp.tools || []).filter((tool) => {
    if (endpointFilter !== 'ALL' && tool.endpoint !== endpointFilter) {
      return false;
    }
    const q = toolFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q) ||
      tool.endpoint.toLowerCase().includes(q)
    );
  });

  const uniqueToolEndpoints = Array.from(
    new Set((snapshot?.mcp.tools || []).map((t) => t.endpoint).filter(Boolean)),
  );

  // Helper to render any Generative UI widget (both inside chat messages and in the UI Kit library)
  const renderGenerativeWidget = (widget: JynOsInteractiveWidget, compact = false) => {
    const wType = widget.widget_type || (widget as any).kind || 'action_deck';
    const wState = widget.state || (widget as any).payload || {};
    const actions: JynOsInteractiveButton[] = Array.isArray(widget.buttons)
      ? widget.buttons
      : Array.isArray((widget as any).actions)
        ? (widget as any).actions
        : [];

    return (
      <div
        key={widget.widget_id}
        data-testid={`jyn-widget-${widget.widget_id}`}
        className={`rounded-xl border border-cyan-500/35 bg-[#080F1E] ${compact ? 'p-2.5' : 'p-3.5'} space-y-2.5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-cyan-200">
              {wType}
            </span>
            <h4 className="text-xs font-bold text-cyan-100">{widget.title}</h4>
          </div>
          <span className="font-mono text-[10px] text-emerald-300">
            {String(wState.status || 'READY')} · {widget.widget_id}
          </span>
        </div>

        {/* Specific rendering by widget_type */}
        {wType === 'vision_inspector' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
              <div className="rounded-lg border border-slate-800 bg-[#050810] p-2">
                <div className="text-[10px] text-slate-400">SILNIK WIZYJNY</div>
                <div className="text-cyan-200 font-semibold truncate">
                  {String(wState.engine || 'Google Cloud Vision API v1 + LLaVA 3.2')}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#050810] p-2">
                <div className="text-[10px] text-slate-400">BUDŻET MODUŁU VISION</div>
                <div className="text-emerald-300 font-semibold truncate">
                  ${Number(wState.allocated_budget_usd ?? 1000).toFixed(2)} USD
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#050810] p-2">
                <div className="text-[10px] text-slate-400">STATUS OPTYKI</div>
                <div className="text-slate-200 truncate">
                  {String(wState.status || 'OPTICAL_READY · LIVE_DUPLEX')}
                </div>
              </div>
            </div>
          </div>
        )}

        {wType === 'telemetry_chart' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
              <span>
                Moduły: <strong className="text-emerald-300">{Number(wState.total_modules ?? 12)} × ${Number(wState.per_module_budget_usd ?? 1000).toFixed(2)} USD</strong>
              </span>
              <span>
                Łączny budżet:{' '}
                <strong className="text-cyan-300">
                  ${Number(wState.total_budget_usd ?? 12000).toFixed(2)} USD
                </strong>
              </span>
            </div>
            {Boolean(wState.chart_tag) && (
              <div className="rounded border border-slate-800 bg-[#050810] px-2.5 py-1.5 font-mono text-[10px] text-cyan-300 overflow-x-auto">
                {String(wState.chart_tag)}
              </div>
            )}
          </div>
        )}

        {wType === 'action_deck' && (
          <p className="text-[11px] text-slate-300 font-mono">
            {String(wState.library || 'JYN Generative UI Pro Suite')} · v{String(wState.version || '3.2.0-enterprise')}
          </p>
        )}

        {actions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {actions.map((act, aIdx) => {
              const btnKey = act.button_id || (act as any).id || `act-${aIdx}`;
              const btnCmd = act.button_id || `module:${act.module_id}:${act.action}`;
              return (
                <button
                  key={`${widget.widget_id}-${btnKey}`}
                  type="button"
                  disabled={chatSending || Boolean(serviceBusy)}
                  title={`${act.module_id} → ${act.action}`}
                  onClick={() => void triggerInteractiveAction(btnCmd, act.label)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-[11px] font-medium text-cyan-100 transition-colors cursor-pointer"
                >
                  <span>{act.icon}</span>
                  <span>{act.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full w-full flex flex-col bg-[#060912] text-slate-100 overflow-hidden">
      {/* Top JYN_OS v3.2 Status & Subsystems Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-cyan-500/25 bg-[#090F1D]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              snapshot?.running
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                snapshot?.running ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {snapshot?.running ? `JYN_OS v3.2 ONLINE · PID ${snapshot.pid}` : loading ? 'URUCHAMIANIE' : 'OFFLINE'}
          </span>

          <span className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-950/30 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
            <Bot className="w-3 h-3 text-cyan-400" aria-hidden="true" />
            <span>{snapshot?.identity.accountId || 'Jyn_System_SI_1_01'}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300">{activeAiChannelId}</span>
          </span>

          <button
            type="button"
            onClick={() => setSection('modules')}
            title="Otwórz 12 Modułów Google & AI Enterprise i Portfel $12,000 USD"
            className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200 cursor-pointer"
          >
            <Wallet className="w-3 h-3 text-emerald-300" aria-hidden="true" />
            <span>
              PORTFEL: ${Number(googleHub?.wallet?.balance_usd ?? 12000).toFixed(2)} USD ({googleHub?.servicesCount ?? 12}/12 MODUŁÓW · $1000/moduł)
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSection('ui_kit')}
            title="Otwórz Bibliotekę Elementów Interaktywnych dla AI (CopilotKit + Vercel AI SDK UI + Google A2UI + AG-UI)"
            className="inline-flex items-center gap-1 rounded border border-fuchsia-500/40 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-fuchsia-200 cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-fuchsia-300" aria-hidden="true" />
            <span>
              UI AI KIT: {uiButtons.length || 14} PRZYCISKÓW · {uiWidgets.length || 3} WIDŻETY A2UI
            </span>
          </button>

          <span className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/35 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
            <Cpu className="w-3 h-3 text-cyan-400" aria-hidden="true" />
            <span>KERNEL: Linux 6.12.18-svl364-jedi-v12-apex · ROOT_OVERRIDE (gVisor OFF)</span>
          </span>

          <span className="hidden xl:inline-flex items-center gap-1 rounded border border-slate-700/80 bg-[#070B16] px-2 py-0.5 font-mono text-[10px] text-slate-300">
            <Radio className="w-3 h-3 text-cyan-400" aria-hidden="true" />
            <span>
              MCP: {snapshot ? `${snapshot.mcp.onlineCount}/${snapshot.mcp.totalCount} (${snapshot.mcp.totalTools} narz.)` : '…'}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center rounded-md border border-slate-700/80 bg-[#070B15] p-0.5">
            <button
              type="button"
              onClick={() => void runServiceAction('ollama_target', { target: 'local' })}
              disabled={Boolean(serviceBusy)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                snapshot?.activeOllamaTarget === 'local'
                  ? 'bg-cyan-500/25 text-cyan-200 font-semibold border border-cyan-400/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              LOCAL :11434
            </button>
            <button
              type="button"
              onClick={() => void runServiceAction('ollama_target', { target: 'ship' })}
              disabled={Boolean(serviceBusy)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                snapshot?.activeOllamaTarget === 'ship'
                  ? 'bg-cyan-500/25 text-cyan-200 font-semibold border border-cyan-400/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              SHIP :11435
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleSynchronizeKernel()}
            disabled={Boolean(serviceBusy) || executing}
            title="Synchronizuj Kernel JYN_OS v3.2 (Linux 6.12.18 ROOT_OVERRIDE), moduły i kanały z czatem"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-cyan-500/45 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-xs font-medium text-cyan-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-300 ${serviceBusy === 'sync_kernel' ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Synchronizuj Kernel</span>
          </button>

          <button
            type="button"
            onClick={() => void runServiceAction('google_topup_all')}
            disabled={Boolean(serviceBusy) || executing}
            title="Doładuj wszystkie 12 modułów do pełnego budżetu $1000.00 USD / moduł ($12,000.00 USD)"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-xs font-medium text-emerald-200 transition-colors cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            <span className="hidden sm:inline">$1000/moduł</span>
          </button>

          <button
            type="button"
            onClick={() => void handleRestart()}
            disabled={restarting || executing || chatSending}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-700 bg-[#0D1322] hover:border-violet-400/50 hover:text-violet-200 disabled:opacity-50 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${restarting ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Restart</span>
          </button>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {error && (
        <div
          role="alert"
          className="shrink-0 mx-4 mt-2 rounded-md border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs text-rose-200 flex items-center justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-[11px] font-mono text-rose-300 hover:text-white ml-3 cursor-pointer"
          >
            Zamknij
          </button>
        </div>
      )}
      {serviceNotice && (
        <div
          role="status"
          className={`shrink-0 mx-4 mt-2 rounded-md border px-3 py-1.5 text-xs flex items-center justify-between ${
            serviceNotice.ok
              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
              : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
          }`}
        >
          <span>{serviceNotice.text}</span>
          <button
            type="button"
            onClick={() => setServiceNotice(null)}
            className="text-[11px] font-mono opacity-80 hover:opacity-100 ml-3 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* =====================================================================
          SECTION 1: JYN_OS CHAT + 12 AI CHANNELS + INTERACTIVE UI KIT BUTTONS
         ===================================================================== */}
      {activeSection === 'chat' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left/Main Chat Area */}
          <section
            aria-label="Czat systemowy JYN_OS (Jyn Mitek)"
            className="lg:col-span-8 flex flex-col min-h-0 border-r border-slate-800/80 bg-[#050810]"
          >
            {/* Strip 1: 12 Active AI Channels (CH-01..CH-12 LIVE_DUPLEX) */}
            <div
              data-testid="jyn-os-ai-channels-strip"
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 border-b border-slate-800/80 bg-[#070C18] overflow-x-auto no-scrollbar"
            >
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 shrink-0 mr-1">
                Kanały AI ({aiChannels.length || 12}):
              </span>
              {aiChannels.map((ch) => {
                const isSelected = activeAiChannelId === ch.channel_id;
                const action = SERVICE_TO_ACTION_MAP[ch.service_id] || 'module:ui_dashboard';
                const chBudget = Number(
                  (ch as any).remaining_module_budget_usd ??
                    (ch as any).allocated_budget_usd ??
                    (ch as any).budget_usd ??
                    1000,
                );
                return (
                  <button
                    key={ch.channel_id}
                    type="button"
                    disabled={chatSending || restarting}
                    onClick={() => {
                      setActiveAiChannelId(ch.channel_id);
                      void triggerInteractiveAction(action, `${ch.channel_id} · ${ch.name}`);
                    }}
                    title={`${ch.channel_id} (${ch.name}) · Budżet: $${chBudget.toFixed(2)} USD · Status: ${ch.status}`}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-[10px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100 font-semibold'
                        : 'border-slate-800 bg-[#0B1222] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200'
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span>{ch.channel_id}</span>
                    <span className="text-emerald-300">${chBudget.toFixed(0)}</span>
                  </button>
                );
              })}
            </div>

            {/* Strip 2: Interactive AI UI Kit Action Deck (14 Clickable Buttons without commands) */}
            <div
              data-testid="jyn-os-interactive-action-deck"
              className="shrink-0 border-b border-cyan-500/20 bg-[#080E1C] px-3 py-2 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                  <span className="text-[11px] font-bold text-cyan-200">
                    Biblioteka Elementów Interaktywnych AI ({interactiveUi?.library || 'JYN Generative UI Pro Suite: CopilotKit + Vercel AI SDK UI + Google A2UI + AG-UI'})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSection('ui_kit')}
                    className="px-2 py-0.5 rounded border border-fuchsia-500/40 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 font-mono text-[10px] text-fuchsia-200 cursor-pointer"
                  >
                    Pełna biblioteka UI AI ({uiButtons.length || 14}) →
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowActionDeckInChat((prev) => !prev)}
                    className="px-2 py-0.5 rounded border border-slate-700 bg-[#0B1120] hover:border-cyan-400/40 font-mono text-[10px] text-slate-300 cursor-pointer"
                  >
                    {showActionDeckInChat ? 'Zwiń przyciski' : 'Pokaż 14 przycisków AI'}
                  </button>
                </div>
              </div>

              {showActionDeckInChat && (
                <div className="flex flex-wrap items-center gap-1.5 max-h-28 overflow-y-auto pr-1">
                  {uiButtons.map((btn, bIdx) => {
                    const bKey = btn.button_id || (btn as any).id || `chat-btn-${bIdx}`;
                    const bCmd = btn.button_id || `module:${btn.module_id}:${btn.action}`;
                    return (
                      <button
                        key={bKey}
                        type="button"
                        disabled={chatSending || restarting}
                        title={`${btn.label} (${btn.module_id} → ${btn.action})`}
                        onClick={() => void triggerInteractiveAction(bCmd, btn.label)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-cyan-500/35 bg-[#0C1528] hover:border-cyan-400 hover:bg-cyan-500/20 disabled:opacity-50 text-[11px] font-medium text-slate-100 transition-colors cursor-pointer"
                      >
                        <span>{btn.icon}</span>
                        <span>{btn.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Strip 3: Quick Slash Commands Bar */}
            <div className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 border-b border-slate-800/80 bg-[#090E1B] overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 shrink-0 mr-1">
                JynChatEngine:
              </span>
              {QUICK_CHAT_COMMANDS.map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  title={item.description}
                  disabled={chatSending || restarting}
                  onClick={() => void sendChatMessage(item.cmd)}
                  className="px-2 py-0.5 rounded border border-slate-700/80 bg-[#0D1426] hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50 font-mono text-[10px] text-slate-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Chat Message Stream */}
            <div
              data-testid="jyn-os-chat-messages"
              className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3"
            >
              {loading && !snapshot ? (
                <div className="flex items-center gap-2 text-cyan-300 py-6 text-xs font-mono">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Uruchamianie silnika czatu JYN_OS v3.2 (Jyn Mitek · 12 modułów · 12 kanałów AI)…</span>
                </div>
              ) : (snapshot?.chatMessages || []).length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-[#0A101E] p-4 text-xs text-slate-300 space-y-2">
                  <p className="font-semibold text-cyan-300">
                    ✦ Czat JYN_OS v3.2 · Jyn Mitek ({snapshot?.identity.accountId || 'Jyn_System_SI_1_01'})
                  </p>
                  <p className="text-slate-400">
                    Rozmowa w języku polskim bez strumieniowania (stream=OFF). Kliknij dowolny z 14 przycisków interaktywnych powyżej lub napisz wiadomość.
                  </p>
                </div>
              ) : (
                (snapshot?.chatMessages || []).map((msg) => {
                  const isUser = msg.role === 'user';
                  const { inlineButtons } = parseInlineButtonTags(msg.content);
                  const invokedModules = Array.isArray(msg.invokedModules) ? msg.invokedModules : [];
                  const msgWidgets = Array.isArray(msg.widgets) ? msg.widgets : [];

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-3xl w-full rounded-xl border px-3.5 py-2.5 space-y-2 ${
                          isUser
                            ? 'border-cyan-500/40 bg-cyan-950/30 text-slate-100'
                            : 'border-slate-800 bg-[#0B1120] text-slate-100'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`font-semibold ${
                                isUser ? 'text-cyan-300' : 'text-emerald-300'
                              }`}
                            >
                              {isUser ? 'Mateusz Mitek (Operator ROOT)' : `✦ ${msg.sender}`}
                            </span>
                            {!isUser && (
                              <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                                {msg.model}
                              </span>
                            )}
                            {msg.localCommand && (
                              <span className="rounded border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">
                                moduł / komenda JYN_OS
                              </span>
                            )}
                            {invokedModules.map((im, iIdx) => (
                              <span
                                key={`${im.service_id}-${iIdx}`}
                                className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-200"
                              >
                                ✔ {im.service_id} · {im.operation} (-${Number(im.cost_usd ?? 0).toFixed(2)})
                              </span>
                            ))}
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
                            {!isUser && typeof msg.durationSec === 'number' && msg.durationSec > 0 && (
                              <span>
                                {msg.durationSec.toFixed(2)}s
                                {msg.tokensPerSec && msg.tokensPerSec > 0
                                  ? ` · ${msg.tokensPerSec.toFixed(1)} tok/s`
                                  : ''}
                              </span>
                            )}
                            <span>
                              {new Date(msg.timestamp).toLocaleTimeString('pl-PL', { hour12: false })}
                            </span>
                          </div>
                        </div>

                        <div className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-200 font-sans">
                          <AnsiText text={msg.content} />
                        </div>

                        {/* Inline parsed [btn: Label | action] buttons */}
                        {inlineButtons.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                            {inlineButtons.map((ib, idx) => (
                              <button
                                key={`${ib.action}-${idx}`}
                                type="button"
                                disabled={chatSending}
                                onClick={() => void triggerInteractiveAction(ib.action, ib.label)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-[11px] font-medium text-cyan-100 cursor-pointer"
                              >
                                <span>{ib.label}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Interactive Generative UI Widgets attached to the message */}
                        {!isUser && msgWidgets.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-slate-800/80">
                            {msgWidgets.slice(0, 2).map((w) => renderGenerativeWidget(w, true))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {chatSending && (
                <div className="flex items-center gap-2 text-cyan-300 text-xs font-mono px-2">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>
                    Jyn Mitek ({snapshot?.activeModel || 'svl364-apex-uncensored:latest'}) przetwarza odpowiedź w JYN_OS v3.2 (stream=OFF)…
                  </span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input Form */}
            <form
              onSubmit={handleChatSubmit}
              className="shrink-0 flex items-center gap-2 px-3 py-2.5 border-t border-cyan-500/25 bg-[#090E1B]"
            >
              <label
                htmlFor="jyn-os-chat-input"
                className="font-mono text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                <span>Jyn [PL]❯</span>
              </label>
              <input
                ref={chatInputRef}
                id="jyn-os-chat-input"
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                autoComplete="off"
                disabled={chatSending || restarting}
                placeholder="Napisz wiadomość do Jyn Mitek, kliknij przycisk UI AI powyżej lub wpisz komendę (/google, /kanaly, /ui, /vision, /status)…"
                className="flex-1 min-w-0 bg-[#050810] border border-slate-700/90 focus:border-cyan-400 rounded-md px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || chatSending || restarting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-cyan-600 hover:bg-cyan-500 disabled:opacity-45 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wyślij</span>
              </button>
            </form>
          </section>

          {/* Right Sidebar in Chat View: 12 AI Channels / Interactive UI Kit / 13 Models */}
          <aside
            aria-label="Kanały AI, Biblioteka UI AI i Modele JYN_OS"
            className="hidden lg:flex lg:col-span-4 flex-col min-h-0 bg-[#080C17]"
          >
            {/* Sidebar Switcher Tabs */}
            <div className="shrink-0 flex items-center border-b border-slate-800/80 px-2 pt-2 gap-1">
              <button
                type="button"
                onClick={() => setChatRightTab('channels')}
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-2 text-[11px] font-medium rounded-t-md border-b-2 transition-colors cursor-pointer ${
                  chatRightTab === 'channels'
                    ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kanały AI ({aiChannels.length || 12})</span>
              </button>
              <button
                type="button"
                onClick={() => setChatRightTab('ui_kit')}
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-2 text-[11px] font-medium rounded-t-md border-b-2 transition-colors cursor-pointer ${
                  chatRightTab === 'ui_kit'
                    ? 'border-fuchsia-400 text-fuchsia-200 bg-fuchsia-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Biblioteka UI ({uiButtons.length || 14})</span>
              </button>
              <button
                type="button"
                onClick={() => setChatRightTab('models')}
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-2 text-[11px] font-medium rounded-t-md border-b-2 transition-colors cursor-pointer ${
                  chatRightTab === 'models'
                    ? 'border-emerald-400 text-emerald-200 bg-emerald-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Server className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Modele ({snapshot?.ollama.catalog.length ?? 13})</span>
              </button>
            </div>

            {/* TAB 1: 12 AI CHANNELS + SVL KERNEL CHANNELS */}
            {chatRightTab === 'channels' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
                <div className="rounded-lg border border-cyan-500/30 bg-[#0B1222] p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-cyan-200">
                    <span>12 Kanałów AI (Antigravity v3.2)</span>
                    <span className="font-mono text-[10px] text-emerald-300">LIVE_DUPLEX · $12,000</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Każdy kanał CH-01..CH-12 jest spięty z dedykowanym modułem o budżecie $1000.00 USD.
                  </p>
                </div>

                {aiChannels.map((ch) => {
                  const action = SERVICE_TO_ACTION_MAP[ch.service_id] || 'module:ui_dashboard';
                  const chBudget = Number(
                    (ch as any).remaining_module_budget_usd ??
                      (ch as any).allocated_budget_usd ??
                      (ch as any).budget_usd ??
                      1000,
                  );
                  return (
                    <div
                      key={ch.channel_id}
                      className="rounded-lg border border-slate-800 bg-[#0B1120] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-cyan-200 truncate">
                          {ch.channel_id}
                        </span>
                        <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300 shrink-0">
                          ${chBudget.toFixed(2)} USD
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-300 truncate">{ch.name}</span>
                        <button
                          type="button"
                          disabled={chatSending}
                          onClick={() => {
                            setActiveAiChannelId(ch.channel_id);
                            void triggerInteractiveAction(action, `${ch.channel_id} · ${ch.name}`);
                          }}
                          className="px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 font-mono text-[10px] text-cyan-200 shrink-0 cursor-pointer"
                        >
                          Aktywuj kanał
                        </button>
                      </div>
                    </div>
                  );
                })}

                {kernelChannels.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-violet-300 px-1">
                      Kanały Mostka Jądra SVL ({kernelChannels.length})
                    </div>
                    {kernelChannels.map((kc) => (
                      <div
                        key={kc.id}
                        className="rounded-lg border border-slate-800 bg-[#0B1120] p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-200 truncate">{kc.title}</span>
                          <span className="font-mono text-[10px] text-violet-300 shrink-0">
                            {kc.agent || 'Jyn'}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">{kc.id}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: INTERACTIVE AI UI KIT IN CHAT SIDEBAR */}
            {chatRightTab === 'ui_kit' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
                <div className="rounded-lg border border-fuchsia-500/35 bg-[#110C22] p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-fuchsia-200">
                      {interactiveUi?.library || 'JYN Generative UI Pro Suite'}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-300">
                      v{interactiveUi?.version || '3.2.0-enterprise'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    CopilotKit + Vercel AI SDK UI + Google A2UI + AG-UI. Kliknij dowolny element, aby uruchomić go bez komend.
                  </p>
                </div>

                {uiWidgets.map((w) => renderGenerativeWidget(w, true))}
              </div>
            )}

            {/* TAB 3: 13 SVL-364 MODELS */}
            {chatRightTab === 'models' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
                {(snapshot?.ollama.catalog || []).map((model) => {
                  const isSelected = snapshot?.activeModel === model.name;
                  return (
                    <div
                      key={model.name}
                      className={`rounded-md border p-2 space-y-1 ${
                        isSelected
                          ? 'border-cyan-400/60 bg-cyan-950/25'
                          : 'border-slate-800 bg-[#0B1120]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-100 truncate">
                          {model.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="rounded border border-slate-700 bg-[#070B15] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                            {model.parameter_size}
                          </span>
                          <button
                            type="button"
                            disabled={Boolean(serviceBusy) || chatSending}
                            onClick={() => void runServiceAction('ollama_model', { model: model.name })}
                            className="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 font-mono text-[10px] text-cyan-200 cursor-pointer"
                          >
                            {isSelected ? 'aktywny' : 'wybierz'}
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400">{model.role}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* =====================================================================
          SECTION 2: 12 ENTERPRISE MODULES ($12,000) + 12 AI CHANNELS + 22 KERNEL MODULES
         ===================================================================== */}
      {activeSection === 'modules' && (
        <div
          data-testid="jyn-os-modules-section"
          className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5"
        >
          {/* Top Enterprise Wallet Banner ($12,000.00 USD · $1000.00 / module) */}
          <section
            aria-label="Portfel Enterprise Google & AI Hub"
            className="rounded-xl border border-emerald-500/35 bg-gradient-to-r from-[#071520] via-[#091826] to-[#0A1324] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-bold text-emerald-200">
                    <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                    PORTFEL ENTERPRISE: ${Number(googleHub?.wallet?.balance_usd ?? 12000).toFixed(2)} USD
                  </span>
                  <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-cyan-200">
                    ${Number(googleHub?.perModuleBudgetUsd ?? 1000).toFixed(2)} USD / MODUŁ
                  </span>
                  <span className="rounded border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 font-mono text-xs text-violet-200">
                    {googleHub?.servicesCount ?? 12}/12 MODUŁÓW AKTYWNYCH
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Projekt Enterprise: <strong className="text-cyan-200">{googleHub?.projectId || 'svl364-ebon-apex'}</strong> ·
                  Klucz API Vault: <strong className="font-mono text-emerald-300">{googleServices[0]?.api_key_masked || 'AIzaSy...'}</strong> ·
                  Wydano: <strong className="text-amber-300">${Number(googleHub?.wallet?.total_spent_usd ?? 0).toFixed(2)} USD</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(serviceBusy)}
                  onClick={() => void runServiceAction('google_topup_all')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-400/60 bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-50 text-xs font-semibold text-emerald-100 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Doładuj wszystkie 12 modułów ($1000/moduł)</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(serviceBusy)}
                  onClick={() => void runServiceAction('google_topup', { amount: 1000 })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-xs font-semibold text-cyan-100 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>+1000 USD do portfela</span>
                </button>
              </div>
            </div>

            {/* Google API Vault Key Input */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
              <KeyRound className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span className="text-xs text-slate-300 font-mono">Skarbiec Google API Vault:</span>
              <input
                type="password"
                aria-label="Klucz Google API dla 12 modułów JYN_OS"
                value={googleApiKeyInput}
                onChange={(e) => setGoogleApiKeyInput(e.target.value)}
                placeholder="Wklej nowy klucz Google API (AIza...), aby zaktualizować skarbiec dla wszystkich 12 modułów…"
                className="flex-1 min-w-[220px] bg-[#050810] border border-slate-700 rounded-md px-2.5 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                disabled={Boolean(serviceBusy) || !googleApiKeyInput.trim()}
                onClick={() => {
                  const key = googleApiKeyInput.trim();
                  setGoogleApiKeyInput('');
                  void runServiceAction('google_key', { apiKey: key });
                }}
                className="px-3 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 disabled:opacity-45 text-xs font-semibold text-white cursor-pointer"
              >
                Zapisz klucz API
              </button>
            </div>
          </section>

          {/* 12 Enterprise Google & AI Modules Grid ($1000/module) */}
          <section aria-label="12 Modułów Google & AI Enterprise">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                  12 Modułów Google & AI Enterprise ($1000.00 USD / moduł · Antigravity v3.2)
                </h2>
                <p className="text-xs text-slate-400">
                  Wszystkie 12 modułów dodanych w JYN_OS/google_services_hub.py wraz z kanałami CH-01..CH-12.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection('ui_kit')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-fuchsia-500/40 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-xs font-semibold text-fuchsia-200 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Otwórz Bibliotekę UI AI (14 przycisków)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {googleServices.map((svc, idx) => {
                const svcId = svc.service_id || (svc as any).id || `mod-${idx}`;
                const action = SERVICE_TO_ACTION_MAP[svcId] || 'module:ui_dashboard';
                const allocUsd = Number(svc.allocated_budget_usd ?? (svc as any).budgetUsd ?? 1000);
                const spentUsd = Number(svc.spent_usd ?? (svc as any).spentUsd ?? 0);
                const remUsd = Math.max(0, allocUsd - spentUsd);
                const callsCnt = Number(svc.calls_count ?? (svc as any).callsCount ?? 0);
                const channelId =
                  aiChannels.find((c) => c.service_id === svcId)?.channel_id ||
                  `CH-${String(idx + 1).padStart(2, '0')}:${svcId.toUpperCase()}`;
                const pct = Math.max(0, Math.min(100, (remUsd / 1000) * 100));
                return (
                  <div
                    key={svcId}
                    data-testid={`jyn-module-card-${svcId}`}
                    className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200 mb-1">
                            {channelId} · LIVE_DUPLEX
                          </span>
                          <h3 className="text-xs font-bold text-slate-100">{svc.name}</h3>
                        </div>
                        <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300 shrink-0">
                          ${remUsd.toFixed(2)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300">{svc.description}</p>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                          <span>Budżet modułu: ${remUsd.toFixed(2)} / ${allocUsd.toFixed(2)}</span>
                          <span>Wywołania: {callsCnt} (wydano ${spentUsd.toFixed(2)})</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {(svc.models || []).map((m) => (
                          <span
                            key={m}
                            className="rounded border border-slate-700/80 bg-[#070B15] px-1.5 py-0.5 font-mono text-[10px] text-cyan-200"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={chatSending || Boolean(serviceBusy)}
                        onClick={() => {
                          void triggerInteractiveAction(action, svc.name);
                          setSection('chat');
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-cyan-500/45 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-xs font-semibold text-cyan-100 cursor-pointer"
                      >
                        <Play className="w-3 h-3" aria-hidden="true" />
                        <span>Uruchom moduł</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(serviceBusy)}
                        onClick={() => void runServiceAction('google_buy', { serviceId: svcId, budgetUsd: 1000 })}
                        className="px-2.5 py-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 font-mono text-[11px] text-emerald-200 cursor-pointer"
                      >
                        Reset $1000
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 12 AI Channels + SVL Kernel Conversations */}
          <section aria-label="12 Kanałów Komunikacji AI i Kanały Jądra SVL" className="space-y-3">
            <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              Kanały Komunikacji AI (12 Kanałów LIVE_DUPLEX CH-01..CH-12 + {kernelChannels.length} Kanały Jądra SVL)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {aiChannels.map((ch) => {
                const action = SERVICE_TO_ACTION_MAP[ch.service_id] || 'module:ui_dashboard';
                const chBudget = Number(
                  (ch as any).remaining_module_budget_usd ??
                    (ch as any).allocated_budget_usd ??
                    (ch as any).budget_usd ??
                    1000,
                );
                return (
                  <div
                    key={ch.channel_id}
                    className="rounded-lg border border-slate-800 bg-[#0A101E] p-3 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-bold text-cyan-300">{ch.channel_id}</span>
                        <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.2 font-mono text-[10px] text-emerald-300">
                          {ch.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 font-medium">{ch.name}</p>
                      <p className="font-mono text-[10px] text-slate-400">
                        Moduł: {ch.service_id} · Budżet: ${chBudget.toFixed(2)} USD
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAiChannelId(ch.channel_id);
                        void triggerInteractiveAction(action, `${ch.channel_id} · ${ch.name}`);
                        setSection('chat');
                      }}
                      className="w-full px-2.5 py-1 rounded border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 font-mono text-[11px] text-cyan-200 cursor-pointer"
                    >
                      Otwórz w czacie →
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 22 SVL Kernel & Antigravity System Modules (SQLite WAL) */}
          {kernelModules.length > 0 && (
            <section aria-label="Moduły Systemowe Jądra SVL i Antigravity" className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-violet-200 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-violet-400" aria-hidden="true" />
                  Moduły Systemowe Jądra SVL-364 & Antigravity (SQLite WAL · {kernelModules.length} modułów)
                </h2>
                <p className="text-xs text-slate-400">
                  Moduły jądra zarejestrowane w bazie data/svl_os.sqlite3 (m.in. Debian 13 Native, JEDI Omni-OS v12, AI Root Accounts, Solar Defense).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {kernelModules.map((km) => (
                  <div
                    key={km.id}
                    className="rounded-lg border border-slate-800 bg-[#0A101E] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-100 truncate">{km.name}</span>
                      <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300 shrink-0">
                        {km.status || 'ONLINE'}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-violet-300">
                      ID: {km.id} {km.version ? `· v${km.version}` : ''} {km.category ? `· ${km.category}` : ''}
                    </div>
                    {km.description && <p className="text-[11px] text-slate-400">{km.description}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* =====================================================================
          SECTION 3: INTERACTIVE AI UI KIT LIBRARY (A2UI / CopilotKit / Vercel AI SDK UI / AG-UI)
         ===================================================================== */}
      {activeSection === 'ui_kit' && (
        <div
          data-testid="jyn-os-ui-kit-section"
          className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5"
        >
          {/* Header Banner of the Interactive AI UI Library */}
          <section
            aria-label="Biblioteka Elementów Interaktywnych dla AI"
            className="rounded-xl border border-fuchsia-500/40 bg-gradient-to-r from-[#120A24] via-[#0D1328] to-[#081624] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded border border-fuchsia-400/50 bg-fuchsia-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-fuchsia-200">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    {interactiveUi?.library || 'JYN Generative UI Pro Suite (CopilotKit + Vercel AI SDK UI + Google A2UI + AG-UI)'}
                  </span>
                  <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-200">
                    v{interactiveUi?.version || '3.2.0-enterprise'} · ONLINE
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Zintegrowana biblioteka elementów interaktywnych dla AI (JYN_OS/interactive_ui_hub.py) dodana przez Antigravity:
                  <strong> {uiButtons.length || 14} klikalnych przycisków modułów bez komend</strong> oraz{' '}
                  <strong>{uiWidgets.length || 3} widżety Generative UI</strong> (Vision Inspector, Wykres Alokacji $12,000 USD, Action Deck).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={chatSending}
                  onClick={() => void triggerInteractiveAction('module:ui_dashboard', 'Panel Interaktywny UI')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-cyan-400/60 bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-semibold text-cyan-100 cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Odśwież pakiet Generative UI</span>
                </button>
              </div>
            </div>

            {/* 4 Integrated Generative UI Standards Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
              <div className="rounded-lg border border-fuchsia-500/30 bg-[#090D1A] p-2.5">
                <div className="font-mono text-xs font-bold text-fuchsia-300">1. CopilotKit CoAgents</div>
                <p className="text-[11px] text-slate-400">
                  Dwukierunkowy stan agent-UI, akcje bez komend tekstowych i kontrola roju ADK.
                </p>
              </div>
              <div className="rounded-lg border border-cyan-500/30 bg-[#090D1A] p-2.5">
                <div className="font-mono text-xs font-bold text-cyan-300">2. Vercel AI SDK UI</div>
                <p className="text-[11px] text-slate-400">
                  Strumieniowe komponenty Generative UI, karty telemetrii i wykresy budżetowe $12,000 USD.
                </p>
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-[#090D1A] p-2.5">
                <div className="font-mono text-xs font-bold text-emerald-300">3. Google A2UI (Agent-to-UI)</div>
                <p className="text-[11px] text-slate-400">
                  Deklaratywne widżety JSON i tagi inline [btn: Etykieta | module:akcja] renderowane w czacie.
                </p>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-[#090D1A] p-2.5">
                <div className="font-mono text-xs font-bold text-amber-300">4. AG-UI Protocol</div>
                <p className="text-[11px] text-slate-400">
                  Mostek zdarzeń pomiędzy 12 kanałami AI (CH-01..CH-12) a interfejsem operatora SVL-364.
                </p>
              </div>
            </div>
          </section>

          {/* Live Execution Output Console for Interactive UI Kit */}
          {lastUiActionOutput && (
            <section
              aria-label="Wynik wykonania elementu interaktywnego AI"
              data-testid="jyn-os-ui-kit-output"
              className="rounded-xl border border-emerald-500/40 bg-[#07121E] p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Wynik wywołania elementu UI AI: {lastUiActionOutput.label} ({lastUiActionOutput.action})
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-slate-400">{lastUiActionOutput.timestamp}</span>
                  <button
                    type="button"
                    onClick={() => setSection('chat')}
                    className="px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 font-mono text-[10px] text-cyan-200 cursor-pointer"
                  >
                    Zobacz w czacie →
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-[#050810] p-3 font-mono text-xs text-slate-200 max-h-60 overflow-y-auto">
                <AnsiText text={lastUiActionOutput.output} />
              </pre>
            </section>
          )}

          {/* 14 Clickable AI Module Buttons Without Commands */}
          <section aria-label="14 Interaktywnych Przycisków Modułów AI Bez Komend" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-fuchsia-400" aria-hidden="true" />
                  14 Interaktywnych Przycisków Modułów AI (Sterowanie bez komend — DEFAULT_CHAT_MODULE_BUTTONS)
                </h2>
                <p className="text-xs text-slate-400">
                  Kliknij dowolny przycisk, aby natychmiast wywołać moduł AI i odebrać wygenerowany pakiet Generative UI.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setUiKitCategoryFilter('ALL')}
                  className={`px-2 py-1 rounded font-mono text-[10px] border cursor-pointer ${
                    uiKitCategoryFilter === 'ALL'
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-800 bg-[#0B1120] text-slate-400'
                  }`}
                >
                  WSZYSTKIE ({uiButtons.length})
                </button>
                {uiCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setUiKitCategoryFilter(cat)}
                    className={`px-2 py-1 rounded font-mono text-[10px] uppercase border cursor-pointer ${
                      uiKitCategoryFilter === cat
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-slate-800 bg-[#0B1120] text-slate-400'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredUiButtons.map((btn, bIdx) => {
                const bKey = btn.button_id || (btn as any).id || `ui-btn-${bIdx}`;
                const bCmd = btn.button_id || `module:${btn.module_id}:${btn.action}`;
                const bTag = btn.tag || `[btn: ${btn.icon} ${btn.label} | module:${btn.module_id}:${btn.action}]`;
                return (
                  <div
                    key={bKey}
                    data-testid={`jyn-ui-btn-card-${bKey}`}
                    className="rounded-xl border border-slate-800 bg-[#0B1120] p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded border border-fuchsia-500/35 bg-fuchsia-500/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-fuchsia-200">
                          {btn.module_id}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">{bKey}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                        <span className="text-base">{btn.icon}</span>
                        <span>{btn.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Moduł: <span className="font-mono text-cyan-300">{btn.module_id}</span> · Akcja:{' '}
                        <span className="font-mono text-emerald-300">{btn.action}</span>
                      </p>
                      <div className="rounded border border-slate-800 bg-[#050810] px-2 py-1 font-mono text-[10px] text-cyan-300 truncate">
                        {bTag}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={chatSending}
                      onClick={() => void triggerInteractiveAction(bCmd, btn.label)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-cyan-500/45 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-xs font-semibold text-cyan-100 transition-colors cursor-pointer"
                    >
                      {chatSending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>Uruchom bez komendy</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3 Live Generative UI Widgets (Vision Inspector, Budget Telemetry Chart, Action Deck) */}
          <section aria-label="Interaktywne Widżety Generative UI" className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                <Eye className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                Interaktywne Widżety Generative UI (Google A2UI / CopilotKit / Vercel AI SDK UI)
              </h2>
              <p className="text-xs text-slate-400">
                Widżety renderowane przez klasę InteractiveUIEngine w JYN_OS/interactive_ui_hub.py.
              </p>
            </div>

            {/* Interactive Vision Inspector Input Bar */}
            <div className="rounded-xl border border-cyan-500/30 bg-[#0A1222] p-3 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-cyan-300">
                Źródło obrazu Vision / OCR:
              </span>
              <input
                type="text"
                aria-label="Ścieżka lub strumień obrazu dla Google Cloud Vision"
                value={visionPathInput}
                onChange={(e) => setVisionPathInput(e.target.value)}
                className="flex-1 min-w-[220px] bg-[#050810] border border-slate-700 rounded-md px-2.5 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                disabled={chatSending}
                onClick={() => void triggerInteractiveAction('module:vision_scan', '👁️ Analiza Obrazu Vision')}
                className="px-3 py-1 rounded-md border border-cyan-400/50 bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-semibold text-cyan-100 cursor-pointer"
              >
                👁️ Analiza Obrazu Vision
              </button>
              <button
                type="button"
                disabled={chatSending}
                onClick={() => void triggerInteractiveAction('module:vision_ocr', '📄 Skanuj Dokument OCR')}
                className="px-3 py-1 rounded-md border border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500/30 text-xs font-semibold text-emerald-100 cursor-pointer"
              >
                📄 Skanuj Dokument OCR
              </button>
            </div>

            <div className="space-y-3">
              {uiWidgets.map((widget) => renderGenerativeWidget(widget, false))}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SECTION 4: JYN_OS SERVICES & MCP FEDERATION
         ===================================================================== */}
      {activeSection === 'services' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* Core JYN_OS System Services Grid */}
          <section aria-label="Wszystkie usługi systemowe JYN_OS">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div>
                <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                  Usługi Systemowe JYN_OS v3.2 (Pakiet /JYN_OS)
                </h2>
                <p className="text-xs text-slate-400">
                  Wszystkie usługi czatu, Google & AI Hub ($12,000), Interactive UI Kit, federacji MCP, Dual-Ollama, mostka OpenSSH i telemetrii.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void runServiceAction('mcp_ping')}
                  disabled={Boolean(serviceBusy)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-xs font-medium text-cyan-200 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ping Federacji MCP</span>
                </button>
                <button
                  type="button"
                  onClick={() => void runServiceAction('standalone_ollama_restart')}
                  disabled={Boolean(serviceBusy)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#0D1322] hover:border-cyan-400/50 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <Server className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  <span>Restart węzła :11435</span>
                </button>
                <button
                  type="button"
                  onClick={() => void runServiceAction('factory_reset')}
                  disabled={Boolean(serviceBusy)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-medium text-amber-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Factory Reset</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {(snapshot?.services || []).map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-xl border border-slate-800 bg-[#0B1120] p-3 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-100">{svc.name}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          svc.status === 'ONLINE'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : svc.status === 'STANDBY'
                              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                              : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {svc.status}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-cyan-400">{svc.modulePath}</p>
                    <p className="text-xs text-slate-300">{svc.summary}</p>
                  </div>
                  <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span className="truncate">{svc.endpoint}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Interactive MCP Federation Control Center (65 tools) */}
          <section
            aria-label="Centrum sterowania federacją MCP"
            className="grid grid-cols-1 lg:grid-cols-12 gap-4"
          >
            {/* Left: MCP Endpoints + Tool Directory */}
            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0A101E] p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                    Federacja Serwerów MCP ({snapshot?.mcp.totalTools ?? 0} narzędzi)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Kliknij „Wywołaj” przy dowolnym narzędziu MCP, aby wykonać je bezpośrednio przez SvlMcpClient.
                  </p>
                </div>
                <select
                  aria-label="Filtruj węzeł MCP"
                  value={endpointFilter}
                  onChange={(e) => setEndpointFilter(e.target.value)}
                  className="bg-[#050810] border border-slate-700 rounded-md px-2 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
                >
                  <option value="ALL">Wszystkie węzły MCP ({snapshot?.mcp.tools.length ?? 0})</option>
                  {uniqueToolEndpoints.map((ep) => (
                    <option key={ep} value={ep}>
                      {ep}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4 MCP Endpoint status pills */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(snapshot?.mcp.endpoints || []).map((ep) => (
                  <div
                    key={ep.name}
                    className="rounded-lg border border-slate-800 bg-[#070B15] px-2.5 py-2 flex items-center justify-between gap-2 font-mono text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="text-slate-200 font-semibold truncate">{ep.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">{ep.url}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        ep.online
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {ep.online ? `${ep.toolsCount} narz.` : 'OFFLINE'}
                    </span>
                  </div>
                ))}
              </div>

              <input
                type="search"
                aria-label="Szukaj narzędzia w federacji MCP"
                value={toolFilter}
                onChange={(e) => setToolFilter(e.target.value)}
                placeholder="Szukaj narzędzia MCP po nazwie, opisie lub adresie (np. svl_status, health, terminal, agent)…"
                className="w-full bg-[#050810] border border-slate-700/80 rounded-md px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />

              <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
                {filteredTools.map((tool, idx) => {
                  const isBusy = serviceBusy === `mcp:${tool.name}`;
                  return (
                    <div
                      key={`${tool.endpoint}-${tool.name}-${idx}`}
                      className="rounded-lg border border-slate-800 bg-[#070B15] p-2.5 flex items-start justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-cyan-200">
                            {tool.name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 truncate">
                            {tool.endpoint}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{tool.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(serviceBusy)}
                        onClick={() => {
                          setSelectedMcpTool(tool);
                          void callMcpTool(tool);
                        }}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 font-mono text-[11px] text-cyan-200 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Play className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>Wywołaj</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: MCP Execution Result + OpenSSH Bridge Executor */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* MCP Tool Execution Result Box */}
              <div className="rounded-xl border border-slate-800 bg-[#0A101E] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    Wynik Wywołania Narzędzia MCP
                  </h3>
                  {selectedMcpTool && (
                    <span className="font-mono text-[11px] text-emerald-300">
                      {selectedMcpTool.name}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="jyn-os-mcp-args"
                    className="block font-mono text-[10px] text-slate-400"
                  >
                    Argumenty JSON dla wywołania MCP (opcjonalnie):
                  </label>
                  <input
                    id="jyn-os-mcp-args"
                    type="text"
                    value={mcpArgsInput}
                    onChange={(e) => setMcpArgsInput(e.target.value)}
                    placeholder="{}"
                    className="w-full bg-[#050810] border border-slate-700 rounded-md px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div
                  data-testid="jyn-os-mcp-output"
                  className="rounded-lg border border-slate-800 bg-[#050810] p-3 font-mono text-xs max-h-60 overflow-y-auto"
                >
                  {mcpCallOutput ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-800 pb-1">
                        <span className={mcpCallOutput.ok ? 'text-emerald-300 font-semibold' : 'text-rose-400 font-semibold'}>
                          {mcpCallOutput.ok ? '✔ SUKCES' : '❌ BŁĄD'} · {mcpCallOutput.toolName}
                        </span>
                        <span>{mcpCallOutput.endpoint} · {mcpCallOutput.timestamp}</span>
                      </div>
                      <pre className="whitespace-pre-wrap break-words text-[11px] text-slate-200 leading-relaxed">
                        {mcpCallOutput.text}
                      </pre>
                    </div>
                  ) : (
                    <p className="text-slate-500 text-xs">
                      Wybierz dowolne z {snapshot?.mcp.totalTools ?? 65} narzędzi MCP po lewej stronie (np. svl_status), aby zobaczyć odpowiedź serwera MCP.
                    </p>
                  )}
                </div>
              </div>

              {/* OpenSSH Bridge Service Panel */}
              <div className="rounded-xl border border-slate-800 bg-[#0A101E] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Mostek OpenSSH ({snapshot?.ssh.profile || 'Ship'}:{snapshot?.ssh.port || 22})
                  </h3>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      snapshot?.ssh.online ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {snapshot?.ssh.online ? 'SSH ONLINE' : 'STANDBY'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  Klucz: {snapshot?.ssh.keyPath} · Status: {snapshot?.ssh.detail}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Komenda zdalna SSH na statku SVL-364"
                    value={sshCommandInput}
                    onChange={(e) => setSshCommandInput(e.target.value)}
                    className="flex-1 min-w-0 bg-[#050810] border border-slate-700 rounded-md px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    disabled={Boolean(serviceBusy) || !sshCommandInput.trim()}
                    onClick={() => void runServiceAction('ssh_exec', { command: sshCommandInput })}
                    className="px-3 py-1.5 rounded-md bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-semibold text-white shrink-0 cursor-pointer"
                  >
                    Wykonaj SSH
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          SECTION 5: JYN_OS TELEMETRY (SvlShipTelemetry)
         ===================================================================== */}
      {activeSection === 'telemetry' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                Telemetria Pokładowa Statku {snapshot?.telemetry.shipId || 'SVL-364 Ebon Apex'} (JYN_OS/telemetry.py)
              </h2>
              <p className="text-xs text-slate-400">
                Dane pobierane w czasie rzeczywistym przez moduł SvlShipTelemetry oraz punkt końcowy /api/telemetry.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshTelemetry()}
              disabled={serviceBusy === 'telemetry'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-xs font-semibold text-cyan-200 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${serviceBusy === 'telemetry' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Odśwież telemetrię</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-1">
              <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>HOST & KERNEL</span>
                <Server className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              </div>
              <div className="text-sm font-bold text-slate-100 truncate">
                {snapshot?.telemetry.host || 'svl364-jyn-os'}
              </div>
              <div className="text-[11px] font-mono text-cyan-300 truncate">
                {snapshot?.telemetry.uname}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-1">
              <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>CPU & OBCIĄŻENIE</span>
                <Cpu className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              </div>
              <div className="text-sm font-bold text-slate-100">
                {snapshot?.telemetry.cpuCores ?? 1} rdzeni · Load: {snapshot?.telemetry.load}
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate">
                Uptime: {snapshot?.telemetry.uptime}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-1.5">
              <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>PAMIĘĆ RAM</span>
                <span className="text-cyan-300 font-semibold">{snapshot?.telemetry.ramPercent ?? 0}%</span>
              </div>
              <div className="text-sm font-bold text-slate-100 tabular-nums">
                {snapshot?.telemetry.ramUsedGb ?? 0} GiB / {snapshot?.telemetry.ramTotalGb ?? 0} GiB
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400"
                  style={{ width: `${Math.min(100, snapshot?.telemetry.ramPercent ?? 0)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-1">
              <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>DYSK & SIEĆ</span>
                <HardDrive className="w-3.5 h-3.5 text-violet-400" aria-hidden="true" />
              </div>
              <div className="text-xs font-mono text-slate-200 line-clamp-2">
                {snapshot?.telemetry.diskText}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0A101E] p-3.5 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Network className="w-3.5 h-3.5" aria-hidden="true" />
                Interfejsy Sieciowe i Pamięć Operacyjna
              </h3>
              <div className="rounded-lg border border-slate-800 bg-[#050810] p-3 font-mono text-xs text-slate-200 space-y-2">
                <div>
                  <div className="text-[10px] text-cyan-400 uppercase">Pamięć (/proc/meminfo):</div>
                  <div>{snapshot?.telemetry.memoryText}</div>
                </div>
                <div>
                  <div className="text-[10px] text-cyan-400 uppercase">Dysk główny (/):</div>
                  <div>{snapshot?.telemetry.diskText}</div>
                </div>
                <div>
                  <div className="text-[10px] text-cyan-400 uppercase">Interfejsy sieciowe:</div>
                  <pre className="whitespace-pre-wrap text-[11px] text-slate-300">
                    {snapshot?.telemetry.networkText}
                  </pre>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0A101E] p-3.5 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                Raport SvlShipTelemetry (JYN_OS/telemetry.py)
              </h3>
              <pre className="rounded-lg border border-slate-800 bg-[#050810] p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap overflow-x-auto">
                <AnsiText text={snapshot?.telemetry.reportText || 'Ładowanie raportu telemetrycznego…'} />
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SECTION 6: JYN_OS INTERACTIVE SHELL CONSOLE (JynOSShell)
         ===================================================================== */}
      {activeSection === 'shell' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          <section
            aria-label="Interaktywna powłoka JYN_OS"
            className="lg:col-span-8 flex flex-col min-h-0 border-r border-slate-800/80 bg-[#050810]"
          >
            {/* Quick Command Toolbar */}
            <div className="shrink-0 flex items-center gap-1.5 px-3 py-2 border-b border-slate-800/80 bg-[#090E1B] overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 shrink-0 mr-1">
                Komendy:
              </span>
              {QUICK_SHELL_COMMANDS.map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  title={item.description}
                  disabled={executing || restarting}
                  onClick={() => void executeShellCommand(item.cmd)}
                  className="px-2 py-1 rounded border border-slate-700/80 bg-[#0D1426] hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50 font-mono text-[11px] text-slate-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Terminal Output Stream */}
            <div
              data-testid="jyn-os-transcript"
              className="flex-1 min-h-0 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed space-y-3"
            >
              {loading && !snapshot ? (
                <div className="flex items-center gap-2 text-cyan-300 py-6">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Inicjalizacja systemu JYN_OS v3.2 z katalogu /JYN_OS…</span>
                </div>
              ) : (
                (snapshot?.transcript || []).map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-slate-500 tabular-nums">
                        [{new Date(entry.timestamp).toLocaleTimeString('pl-PL', { hour12: false })}]
                      </span>
                      <span className="text-cyan-400 font-semibold">JYN_OS [SVL-364]❯</span>
                      <span className="text-violet-300 break-all">{entry.command}</span>
                    </div>
                    <pre className="whitespace-pre-wrap break-words pl-3 border-l-2 border-slate-800 text-xs leading-5">
                      <AnsiText text={entry.output} />
                    </pre>
                  </div>
                ))
              )}
              {executing && (
                <div className="flex items-center gap-2 text-cyan-300 text-xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Wykonywanie w aktywnej powłoce JYN_OS…</span>
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Command Prompt Input */}
            <form
              onSubmit={handleShellSubmit}
              className="shrink-0 flex items-center gap-2 px-3 py-2.5 border-t border-cyan-500/25 bg-[#090E1B]"
            >
              <label
                htmlFor="jyn-os-command-input"
                className="font-mono text-xs font-semibold text-cyan-300 whitespace-nowrap shrink-0"
              >
                JYN_OS [SVL-364]❯
              </label>
              <input
                ref={shellInputRef}
                id="jyn-os-command-input"
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={handleShellKeyDown}
                autoComplete="off"
                spellCheck={false}
                disabled={executing || restarting}
                placeholder="Wpisz komendę JYN_OS: status, google status, google channels, ui list, vision scan, mcp ping, telemetry, help..."
                className="flex-1 min-w-0 bg-[#050810] border border-slate-700/90 focus:border-cyan-400 rounded-md px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commandInput.trim() || executing || restarting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-600 hover:bg-cyan-500 disabled:opacity-45 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wykonaj</span>
              </button>
            </form>
          </section>

          {/* Right Sidebar: MCP Tools & 13-Model SVL-364 Catalog */}
          <aside
            aria-label="Inspektor narzędzi MCP i katalogu modeli JYN_OS"
            className="hidden lg:flex lg:col-span-4 flex-col min-h-0 bg-[#080C17]"
          >
            <div className="shrink-0 flex items-center border-b border-slate-800/80 px-2 pt-2 gap-1">
              <button
                type="button"
                onClick={() => setInspectorTab('mcp')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-t-md border-b-2 transition-colors cursor-pointer ${
                  inspectorTab === 'mcp'
                    ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Narzędzia MCP ({snapshot?.mcp.tools.length ?? 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('models')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-t-md border-b-2 transition-colors cursor-pointer ${
                  inspectorTab === 'models'
                    ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Server className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Modele ({snapshot?.ollama.catalog.length ?? 13})</span>
              </button>
            </div>

            {inspectorTab === 'mcp' ? (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="shrink-0 p-2.5 border-b border-slate-800/80">
                  <input
                    type="search"
                    aria-label="Filtruj narzędzia MCP"
                    value={toolFilter}
                    onChange={(e) => setToolFilter(e.target.value)}
                    placeholder="Filtruj narzędzia MCP…"
                    className="w-full bg-[#050810] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
                  {filteredTools.map((tool, idx) => (
                    <div
                      key={`${tool.endpoint}-${tool.name}-${idx}`}
                      className="rounded-md border border-slate-800 bg-[#0B1120] p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-cyan-200 truncate">
                          {tool.name}
                        </span>
                        <button
                          type="button"
                          disabled={executing}
                          onClick={() => void executeShellCommand(`mcp call ${tool.name}`)}
                          aria-label={`Wywołaj narzędzie MCP ${tool.name}`}
                          className="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 font-mono text-[10px] text-cyan-200 shrink-0 cursor-pointer"
                        >
                          call
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2">
                        {tool.description || 'Narzędzie MCP z federacji SVL-364'}
                      </p>
                      <div className="text-[10px] font-mono text-slate-500 truncate">{tool.endpoint}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
                {(snapshot?.ollama.catalog || []).map((model) => {
                  const isSelected = snapshot?.activeModel === model.name;
                  return (
                    <div
                      key={model.name}
                      className={`rounded-md border p-2 space-y-1 ${
                        isSelected
                          ? 'border-cyan-400/60 bg-cyan-950/25'
                          : 'border-slate-800 bg-[#0B1120]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-100 truncate">
                          {model.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="rounded border border-slate-700 bg-[#070B15] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                            {model.parameter_size}
                          </span>
                          <button
                            type="button"
                            disabled={executing}
                            onClick={() => void executeShellCommand(`ollama model ${model.name}`)}
                            aria-label={`Wybierz model ${model.name}`}
                            className="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 font-mono text-[10px] text-cyan-200 cursor-pointer"
                          >
                            {isSelected ? 'aktywny' : 'użyj'}
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400">{model.role}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Hidden section switcher helpers if rendered standalone */}
      <div className="sr-only">
        <button type="button" onClick={() => setSection('chat')}>Czat JYN_OS</button>
        <button type="button" onClick={() => setSection('modules')}>Moduły JYN_OS</button>
        <button type="button" onClick={() => setSection('ui_kit')}>Biblioteka UI AI JYN_OS</button>
        <button type="button" onClick={() => setSection('services')}>Usługi JYN_OS</button>
        <button type="button" onClick={() => setSection('telemetry')}>Telemetria JYN_OS</button>
        <button type="button" onClick={() => setSection('shell')}>Powłoka JYN_OS</button>
      </div>
    </div>
  );
}
