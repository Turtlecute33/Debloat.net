// Temporary: prints what Firefox makes of the policies in the registry.
import { spawn } from 'node:child_process';

const driver = spawn(`${process.env.GECKOWEBDRIVER}\\geckodriver.exe`, ['--port', '4455', '--allow-system-access'], { stdio: 'ignore' });
const call = async (method, path, body) => {
  const response = await fetch(`http://127.0.0.1:4455${path}`, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' } });
  const { value } = await response.json();
  if (value?.error) throw new Error(`${value.error}: ${value.message}`);
  return value;
};
await new Promise((resolve) => { setTimeout(resolve, 3000); });
try {
  const { sessionId, capabilities } = await call('POST', '/session', { capabilities: { alwaysMatch: { 'moz:firefoxOptions': { args: ['-headless'] } } } });
  console.log('Firefox', capabilities.browserVersion);
  await call('POST', `/session/${sessionId}/moz/context`, { context: 'chrome' });
  const result = await call('POST', `/session/${sessionId}/execute/sync`, { args: [], script: `
    const names = ['privacy.globalprivacycontrol.enabled', 'media.peerconnection.ice.default_address_only', 'network.http.speculative-parallel-limit', 'network.prefetch-next', 'network.dns.disablePrefetch', 'network.predictor.enabled', 'browser.urlbar.suggest.searches', 'browser.search.suggest.enabled', 'dom.security.https_only_mode', 'privacy.trackingprotection.enabled', 'browser.contentblocking.category', 'nimbus.rollouts.enabled', 'datareporting.healthreport.uploadEnabled', 'network.trr.mode', 'doh-rollout.mode', 'dom.webserial.enabled'];
    const read = (n) => { const t = Services.prefs.getPrefType(n); return t === 128 ? Services.prefs.getBoolPref(n) : t === 64 ? Services.prefs.getIntPref(n) : t === 32 ? Services.prefs.getStringPref(n) : null; };
    return { status: Services.policies.status, active: Services.policies.getActivePolicies(), prefs: Object.fromEntries(names.map((n) => [n, String(read(n)) + (Services.prefs.prefIsLocked(n) ? ' (locked)' : '')])) };` });
  console.log(JSON.stringify(result, null, 1));
  await call('DELETE', `/session/${sessionId}`);
} catch (error) { console.log('FAILED', error.message); } finally { driver.kill(); }
