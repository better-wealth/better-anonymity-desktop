import { useCallback, useEffect, useMemo, useReducer, type Dispatch, type SetStateAction } from 'react';
import type {
  BackendEngine,
  CommandEnvelope,
  MultitorAction,
} from '../../../../electron/backend/core/ipc-contract';
import { multitorGenericCommand } from '../commands';
import { getCommandEventPayload, getCommandText } from '../../shared/command-results';
import { getApplyPfRulesMessage, getBridgeValidationIssues, getBridgeValidationLines, getBridgeValidationMessage } from '../../shared/helper-results';
import { getStatusSnapshotData } from '../../shared/stream-events';
import { useToolStream } from '../../shared/useToolStream';
import { applyPfRules, fetchHaproxyStats, getNetworkInterfaces, runProxyTests, validateBridgeLines } from '../../shared/bridge.js';
import { BRIDGE_EXAMPLES } from '../config/bridges';
import type { MultitorConfiguratorState } from '../config/state';
import { useMultitorCommandRunner } from './useMultitorCommandRunner';
import type { MultitorStatusSnapshot, MultitorVerifyResults } from '../types';
import { selectMultitorInstanceArgs } from '../state/selectors';
import { createInitialMultitorDashboardState, multitorDashboardReducer } from '../state/dashboard';

export interface UseMultitorDashboardOptions {
  configState: MultitorConfiguratorState;
  engine: BackendEngine;
  selectedInstance: string;
  setConfigState: Dispatch<SetStateAction<MultitorConfiguratorState>>;
  setConfigText: (key: keyof MultitorConfiguratorState, value: string) => void;
}

export function useMultitorDashboard(options: UseMultitorDashboardOptions) {
  const [state, dispatch] = useReducer(multitorDashboardReducer, undefined, createInitialMultitorDashboardState);
  const { configState, engine, selectedInstance, setConfigState, setConfigText } = options;
  const {
    backendIssue,
    bridgeMessage,
    bridgeValidation,
    bridgeValidationResult,
    busy,
    connectionTests,
    haproxyStats,
    lastEnvelope,
    logOutput,
    networkSnapshot,
    pfApplyMessage,
    pfApplyResult,
    statusHistory,
    statusSnapshot,
    statusStreaming,
    verifyResults,
  } = state;

  const setBusy = useCallback((value: boolean) => {
    dispatch({ type: 'setBusy', value });
  }, []);

  const setBackendIssue = useCallback((value: typeof backendIssue) => {
    dispatch({ type: 'setBackendIssue', value });
  }, []);

  const setLastEnvelope = useCallback((value: CommandEnvelope | null) => {
    dispatch({ type: 'setLastEnvelope', value });
  }, []);

  const setLogOutput = useCallback((value: string) => {
    dispatch({ type: 'setLogOutput', value });
  }, []);

  const setStatusStreaming = useCallback((value: boolean) => {
    dispatch({ type: 'setStatusStreaming', value });
  }, []);

  const pushStatusSnapshot = useCallback((snapshot: MultitorStatusSnapshot) => {
    dispatch({ type: 'pushStatusSnapshot', snapshot });
  }, []);

  const setVerifyResults = useCallback((value: MultitorVerifyResults | null) => {
    dispatch({ type: 'setVerifyResults', value });
  }, []);

  const instanceArgs = useMemo(
    () => selectMultitorInstanceArgs({ selectedInstance }),
    [selectedInstance],
  );

  const statusStreamRequest = useMemo(
    () => ({
      tool: 'multitor' as const,
      kind: 'status' as const,
      engine,
      args: instanceArgs,
      intervalMs: 8_000,
    }),
    [engine, instanceArgs],
  );

  const statusStream = useToolStream(statusStreamRequest, {
    enabled: statusStreaming,
    onData: (event) => {
      const snapshot = getStatusSnapshotData<MultitorStatusSnapshot>(event);
      if (snapshot) {
        pushStatusSnapshot(snapshot);
      }
    },
    onError: (issue) => {
      setBackendIssue(issue);
    },
  });

  const runRequest = useMultitorCommandRunner({
    setBusy,
    setBackendIssue,
    setLastEnvelope,
    asStatusSnapshot: (envelope) => getCommandEventPayload<MultitorStatusSnapshot>(envelope, 'status_snapshot'),
    asVerifyResults: (envelope) => getCommandEventPayload<MultitorVerifyResults>(envelope, 'verify_results'),
    setStatusSnapshot: pushStatusSnapshot,
    setVerifyResults,
    setLogOutput,
    asText: (envelope) => getCommandText(envelope),
  });

  const runCommand = useCallback(
    async (action: MultitorAction, args?: string[], privileged = false) =>
      runRequest(
        multitorGenericCommand(
          action as Exclude<MultitorAction, 'init' | 'validate' | 'policy-resolve' | 'install-launchd' | 'uninstall-launchd'>,
          engine,
          args,
          privileged,
        ),
      ),
    [engine, runRequest],
  );

  const refreshNetworkInterfaces = useCallback(async () => {
    const result = await getNetworkInterfaces();
    dispatch({ type: 'setNetworkSnapshot', value: result });
    if (result.detectedDefault && !configState.interfaceName) {
      setConfigText('interfaceName', result.detectedDefault);
    }
    return result;
  }, [configState.interfaceName, setConfigText]);

  const autoDetectInterface = useCallback(async () => {
    const result = await refreshNetworkInterfaces();
    if (result.detectedDefault) {
      setConfigText('interfaceName', result.detectedDefault);
    } else if (result.interfaces[0]) {
      setConfigText('interfaceName', result.interfaces[0].name);
    }
  }, [refreshNetworkInterfaces, setConfigText]);

  const refreshHaproxyStats = useCallback(async () => {
    const result = await fetchHaproxyStats({
      port: configState.haproxyStatsPort,
      username: configState.haproxyStatsUser,
      password: configState.haproxyStatsPass,
    });
    dispatch({ type: 'setHaproxyStats', value: result });
    return result;
  }, [configState.haproxyStatsPass, configState.haproxyStatsPort, configState.haproxyStatsUser]);

  const runConnectionTests = useCallback(async () => {
    const result = await runProxyTests({
      socksPort: configState.socksBase,
      httpPort: configState.usePrivoxy ? configState.privoxyBase : null,
      controlPort: configState.controlBase,
      statsPort: configState.haproxyStatsPort,
      statsUsername: configState.haproxyStatsUser,
      statsPassword: configState.haproxyStatsPass,
    });
    dispatch({ type: 'setConnectionTests', value: result });
    return result;
  }, [
    configState.controlBase,
    configState.haproxyStatsPass,
    configState.haproxyStatsPort,
    configState.haproxyStatsUser,
    configState.privoxyBase,
    configState.socksBase,
    configState.usePrivoxy,
  ]);

  const applyPfRulesNow = useCallback(async (pfPreview: string) => {
    const result = await applyPfRules({
      rules: pfPreview,
      anchorName: 'multitor',
      apply: true,
    });
    dispatch({ type: 'setPfApplyResult', value: result });
    dispatch({
      type: 'setPfApplyMessage',
      value: getApplyPfRulesMessage(result),
    });
    return result;
  }, []);

  const validateAndAddBridges = useCallback(async () => {
    const result = await validateBridgeLines({
      transport: configState.bridgeTransport,
      lines: configState.bridgeLines,
    });
    dispatch({ type: 'setBridgeValidationResult', value: result });
    dispatch({
      type: 'setBridgeValidation',
      value: result.ok ? [getBridgeValidationMessage(result)] : getBridgeValidationIssues(result).length > 0 ? getBridgeValidationIssues(result) : [result.hint],
    });
    if (result.ok) {
      setConfigState((current) => ({
        ...current,
        bridgeLines: getBridgeValidationLines(result).join('\n'),
        useBridges: getBridgeValidationLines(result).length > 0,
      }));
      dispatch({
        type: 'setBridgeMessage',
        value: `Saved ${getBridgeValidationLines(result).length} ${configState.bridgeTransport} bridge line(s).`,
      });
    } else {
      dispatch({
        type: 'setBridgeMessage',
        value: getBridgeValidationMessage(result),
      });
    }
    return result;
  }, [configState.bridgeLines, configState.bridgeTransport, setConfigState]);

  const loadBridgeExample = useCallback(() => {
    const example = BRIDGE_EXAMPLES[configState.bridgeTransport] ?? '';
    setConfigState((current) => ({ ...current, bridgeLines: example }));
    dispatch({
      type: 'setBridgeMessage',
      value: `Loaded ${configState.bridgeTransport} example bridge lines.`,
    });
  }, [configState.bridgeTransport, setConfigState]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      void validateBridgeLines({
          transport: configState.bridgeTransport,
          lines: configState.bridgeLines,
        })
        .then((result) => {
          dispatch({ type: 'setBridgeValidationResult', value: result });
          dispatch({
            type: 'setBridgeValidation',
            value: result.ok
              ? [getBridgeValidationMessage(result), ...getBridgeValidationLines(result).slice(0, 1)]
              : getBridgeValidationIssues(result).length > 0
                ? getBridgeValidationIssues(result)
                : [result.hint],
          });
        })
        .catch((error) => {
          dispatch({ type: 'setBridgeValidationResult', value: null });
          dispatch({
            type: 'setBridgeValidation',
            value: [error instanceof Error ? error.message : 'Bridge validation failed.'],
          });
        });
    }, 150);
    return () => clearTimeout(timeout);
  }, [configState.bridgeLines, configState.bridgeTransport]);

  useEffect(() => {
    void refreshNetworkInterfaces();
    void refreshHaproxyStats();
  }, [refreshHaproxyStats, refreshNetworkInterfaces]);

  useEffect(() => {
    void runCommand('status', instanceArgs);
    void runCommand('verify', instanceArgs);
  }, [instanceArgs, runCommand]);

  useEffect(() => {
    void refreshHaproxyStats();
  }, [configState.haproxyStatsPass, configState.haproxyStatsPort, configState.haproxyStatsUser, refreshHaproxyStats]);

  const activeInstances = useMemo(() => statusSnapshot?.instances ?? [], [statusSnapshot]);

  return {
    activeInstances,
    applyPfRulesNow,
    autoDetectInterface,
    backendIssue,
    bridgeMessage,
    bridgeValidation,
    bridgeValidationResult,
    busy,
    connectionTests,
    haproxyStats,
    lastEnvelope,
    loadBridgeExample,
    logOutput,
    networkSnapshot,
    pfApplyMessage,
    pfApplyResult,
    refreshHaproxyStats,
    refreshNetworkInterfaces,
    runCommand,
    runConnectionTests,
    runRequest,
    setBackendIssue,
    setLogOutput,
    setStatusStreaming,
    statusHistory,
    statusSnapshot,
    statusStream,
    statusStreaming,
    validateAndAddBridges,
    verifyResults,
  };
}
