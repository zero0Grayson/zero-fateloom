import { useMemo, useState, type FormEvent } from 'react';
import { MEANING_SOURCE } from '../data/tarot';
import {
  DEFAULT_AI_CONFIG,
  describeAiError,
  normalizeAiConfig,
  validateAiConfig,
  type AiApiConfig,
  type AiModelOption,
} from '../lib/aiApi';
import { Icon } from './Art';
import { Modal } from './Modal';

interface SettingsModalProps {
  motion: boolean;
  onToggleMotion: () => void;
  sound: boolean;
  onToggleSound: () => void;
  music: boolean;
  onToggleMusic: () => void;
  aiConfig: AiApiConfig;
  apiKeyPresent: boolean;
  onSaveApi: (
    config: AiApiConfig,
    apiKey: string,
    clearKey: boolean,
  ) => { ok: boolean; error?: string };
  onClearApiKey: () => void;
  onTestApi: (config: AiApiConfig, typedKey: string) => Promise<AiModelOption[]>;
  onClose: () => void;
}

export function SettingsModal({
  motion,
  onToggleMotion,
  sound,
  onToggleSound,
  music,
  onToggleMusic,
  aiConfig,
  apiKeyPresent,
  onSaveApi,
  onClearApiKey,
  onTestApi,
  onClose,
}: SettingsModalProps) {
  const [baseUrl, setBaseUrl] = useState(aiConfig.baseUrl);
  const [model, setModel] = useState(aiConfig.model);
  const [stream, setStream] = useState(aiConfig.stream);
  const [temperature, setTemperature] = useState(String(aiConfig.temperature));
  const [keyInput, setKeyInput] = useState('');
  const [models, setModels] = useState<AiModelOption[]>([]);
  const [busy, setBusy] = useState<'test' | 'save' | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const draftConfig = useMemo<AiApiConfig>(
    () => ({
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      stream,
      temperature: Number(temperature),
      timeoutMs: aiConfig.timeoutMs || DEFAULT_AI_CONFIG.timeoutMs,
    }),
    [baseUrl, model, stream, temperature, aiConfig.timeoutMs],
  );

  const effectiveKey = keyInput.trim() || '';
  const hasUsableKey = Boolean(effectiveKey) || apiKeyPresent;

  const runTest = async () => {
    if (busy) return;
    setMessage(null);
    const config = normalizeAiConfig(draftConfig);
    const error = validateAiConfig(config);
    if (error) {
      setMessage({ kind: 'error', text: error });
      return;
    }
    if (!hasUsableKey) {
      setMessage({ kind: 'error', text: '请先填写 API 密钥，再测试连接。' });
      return;
    }
    setBusy('test');
    try {
      const list = await onTestApi(config, keyInput);
      setModels(list);
      if (list.length === 0) {
        setMessage({ kind: 'ok', text: '连接成功，但服务端没有返回可用模型；可以手动填写模型名称。' });
      } else {
        const exists = list.some((item) => item.id === config.model);
        const nextModel = exists ? config.model : list[0].id;
        if (!exists) setModel(nextModel);
        setMessage({ kind: 'ok', text: `连接成功，读取到 ${list.length} 个模型。` });
      }
    } catch (err) {
      const text = describeAiError(err);
      setMessage({
        kind: 'error',
        text: `连接失败：${text}${/跨域|CORS|网络请求失败/i.test(text) ? '（如果是浏览器直连被拦截，需要服务端允许跨域，或后续改用桌面端/后端转发。）' : ''}`,
      });
    } finally {
      setBusy(null);
    }
  };

  const handleSave = (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setMessage(null);
    const config = normalizeAiConfig(draftConfig);
    const configError = validateAiConfig(config);
    if (configError) {
      setMessage({ kind: 'error', text: configError });
      return;
    }
    const result = onSaveApi(config, keyInput, false);
    if (!result.ok) {
      setMessage({ kind: 'error', text: result.error || '保存失败。' });
      return;
    }
    setKeyInput('');
    setBaseUrl(config.baseUrl);
    setModel(config.model);
    setMessage({
      kind: 'ok',
      text: hasUsableKey
        ? '已保存。回到牌桌打开「AI 解牌」，就会用真实模型回答。'
        : '已保存接口地址与模型；还没填密钥，所以仍然使用本地演示解读。',
    });
  };

  const handleClearKey = () => {
    onClearApiKey();
    setKeyInput('');
    setMessage({ kind: 'ok', text: '已清除本次标签页里的 API 密钥，之后会使用本地演示解读。' });
  };

  const resetDefaults = () => {
    setBaseUrl(DEFAULT_AI_CONFIG.baseUrl);
    setModel(DEFAULT_AI_CONFIG.model);
    setStream(DEFAULT_AI_CONFIG.stream);
    setTemperature(String(DEFAULT_AI_CONFIG.temperature));
    setMessage({ kind: 'ok', text: '已填入默认的接口地址与模型（还没有保存）。' });
  };

  return (
    <Modal className="sheet-modal settings-modal" labelledBy="settings-title" testId="settings-modal" onClose={onClose}>
      <header className="sheet-head">
        <div>
          <p className="eyebrow">SETTINGS & NOTES · 设置与说明</p>
          <h2 id="settings-title">设置</h2>
        </div>
        <div className="sheet-head-right">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭设置" data-testid="settings-close">
            <Icon name="close" />
          </button>
        </div>
      </header>

      <div className="settings-body">
        <section className="settings-section">
          <div className="settings-row">
            <div>
              <h3>画面动效</h3>
              <p>控制星尘闪烁、烛光呼吸、卡牌过渡与牌堆动画。关闭后所有内容仍然可用，只是不再播放动效。</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={motion}
              className={`switch ${motion ? 'is-on' : ''}`}
              onClick={onToggleMotion}
              data-testid="motion-switch"
              aria-label="画面动效开关"
            >
              <span />
              <em>{motion ? '已开启' : '已关闭'}</em>
            </button>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-row">
            <div>
              <h3>操作音效</h3>
              <p>开抽屉、取牌、洗牌、发牌、翻牌、收纳等操作音效；素材来自 Kenney.nl 的 CC0 公共领域音效包（可商用、无需署名）。</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sound}
              className={`switch ${sound ? 'is-on' : ''}`}
              onClick={onToggleSound}
              data-testid="sound-switch"
              aria-label="操作音效开关"
            >
              <span />
              <em>{sound ? '已开启' : '已关闭'}</em>
            </button>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-row">
            <div>
              <h3>塔罗氛围背景音乐</h3>
              <p>循环播放的塔罗氛围音乐，来自 OpenGameArt 的 CC0 公共领域曲目《Mystical Enigmatic Background Music》（可商用、无需署名）；第一次点击页面后自动开始。</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={music}
              className={`switch ${music ? 'is-on' : ''}`}
              onClick={onToggleMusic}
              data-testid="music-switch"
              aria-label="背景音乐开关"
            >
              <span />
              <em>{music ? '已开启' : '已关闭'}</em>
            </button>
          </div>
        </section>

        <section className="settings-section api-section" data-testid="api-section">
          <div className="api-section-head">
            <div>
              <h3>AI 接口设置</h3>
              <p>填写 OpenAI 兼容接口后，牌桌里的「AI 解牌」会请求真实模型；不填密钥就继续用本地演示解读。</p>
            </div>
            <span
              className={`api-state-pill ${hasUsableKey ? 'is-ready' : ''}`}
              data-testid="api-state"
            >
              {hasUsableKey ? '已填写密钥' : '未填密钥 · 本地演示'}
            </span>
          </div>

          <form className="api-form" onSubmit={handleSave} autoComplete="off">
            <div className="api-grid">
              <label className="api-field">
                <span>Base URL（接口地址）</span>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  placeholder="http://主机:端口/v1"
                  spellCheck={false}
                  disabled={busy !== null}
                  data-testid="api-base-url"
                />
                <small>只支持 http / https；不要包含用户名密码、? 查询参数或 #。</small>
              </label>
              <label className="api-field">
                <span>模型名称</span>
                <div className="api-model-row">
                  <input
                    type="text"
                    list="ai-model-options"
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder="先测试并拉取模型，或手动填写"
                    spellCheck={false}
                    disabled={busy !== null}
                    data-testid="api-model"
                    style={{ flex: '1 1 auto', minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={runTest}
                    disabled={busy !== null}
                    data-testid="api-test"
                  >
                    {busy === 'test' ? '测试中…' : '测试并拉取'}
                  </button>
                </div>
                {models.length > 0 && (
                  <select
                    aria-label="从已拉取的模型中选择"
                    value={models.some((item) => item.id === model) ? model : ''}
                    onChange={(event) => {
                      if (event.target.value) setModel(event.target.value);
                    }}
                    data-testid="api-model-select"
                  >
                    <option value="">{`从 ${models.length} 个模型里选择…`}</option>
                    {models.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name && item.name !== item.id ? `${item.name}（${item.id}）` : item.id}
                      </option>
                    ))}
                  </select>
                )}
                <datalist id="ai-model-options">
                  {models.map((item) => (
                    <option key={item.id} value={item.id} />
                  ))}
                </datalist>
              </label>
            </div>

            <div className="api-grid">
              <label className="api-field">
                <span>API 密钥</span>
                <input
                  type="password"
                  value={keyInput}
                  onChange={(event) => setKeyInput(event.target.value)}
                  placeholder={apiKeyPresent ? '已保存（仅本次标签页）；输入新密钥可替换' : '粘贴你的 API 密钥'}
                  autoComplete="new-password"
                  spellCheck={false}
                  disabled={busy !== null}
                  data-testid="api-key"
                />
                <small>密钥只放在内存 / sessionStorage，关闭标签页就清除；不写入存档、配置文件或日志。</small>
              </label>
              <label className="api-field">
                <span>温度（0～2，越大越发散）</span>
                <input
                  type="number"
                  min={0}
                  max={2}
                  step={0.1}
                  value={temperature}
                  onChange={(event) => setTemperature(event.target.value)}
                  disabled={busy !== null}
                  data-testid="api-temperature"
                />
                <small>默认 0.8；超时 60000 毫秒。</small>
              </label>
            </div>

            <div className="api-options">
              <label className="api-check">
                <input
                  type="checkbox"
                  checked={stream}
                  onChange={(event) => setStream(event.target.checked)}
                  data-testid="api-stream"
                />
                <span>流式输出（SSE，像打字一样逐段显示）</span>
              </label>
              <button type="button" className="btn btn-ghost btn-xs" onClick={resetDefaults} disabled={busy !== null}>
                填入默认地址
              </button>
            </div>

            {message && (
              <div
                className={`api-message ${message.kind === 'ok' ? 'is-ok' : 'is-error'}`}
                role="status"
                data-testid="api-message"
              >
                {message.text}
              </div>
            )}

            <div className="api-actions">
              <button type="submit" className="btn btn-gold btn-sm" disabled={busy !== null} data-testid="api-save">
                {busy === 'save' ? '保存中…' : '保存接口设置'}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={runTest}
                disabled={busy !== null}
                data-testid="api-test-bottom"
              >
                {busy === 'test' ? '测试中…' : '测试连接'}
              </button>
              {apiKeyPresent && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleClearKey}
                  disabled={busy !== null}
                  data-testid="api-clear-key"
                >
                  清除密钥
                </button>
              )}
              <span className="api-spacer" />
              <span className="api-footnote">
                未配置密钥时仍为<strong>本地演示</strong>，不是真实大模型
              </span>
            </div>
          </form>

          <p className="api-footnote" style={{ marginTop: 8 }}>
            注意：这是纯前端页面，密钥只能临时保存在当前标签页；正式桌面/安卓版会改由系统安全存储保管。
            浏览器直接请求外部接口时，如果服务端没有允许跨域（CORS），会被浏览器拦截并自动回退到本地演示解读。
          </p>
        </section>

        <section className="settings-section">
          <h3>关于当前原型</h3>
          <p>
            这是「zero · 命运织机」的<strong>电脑横版可交互原型（v0.4）</strong>，重点验证横屏画面布局、占卜主流程、多比例适配与自定义牌阵。
            当前已包含：封面、准备与内置/自定义牌阵选择、牌盒 / 牌堆 / 洗牌 / 逐张发牌 / 翻牌、本地牌义、全部牌意、收纳保存、历史记录与笔记、牌库与收藏、牌组导入导出、桌面布置编辑、CC0 操作音效、页面布局编辑（仅开发用）、横屏多比例适配与真实模型 API 接入入口。
          </p>
          <ul className="settings-list">
            <li><strong>美术：</strong>牌盒、抽屉与织线引路人已替换为你提供的正式美术图；其余封面、牌面、桌布与图标仍是程序矢量占位，牌面与牌背可在牌组里整套替换；素材说明见项目里的 <code>docs/ART_ASSETS.md</code>。</li>
            <li><strong>AI 解读：</strong>未填写 API 密钥时，回答由本地规则根据真实牌面生成，用来展示布局、对话和操作流程，<em>不是真实大模型回答</em>；填好上面的接口与密钥后，才会请求真实模型。</li>
            <li><strong>音乐与音效：</strong>已接入 CC0 免费可商用操作音效与循环背景音乐《Mystical Enigmatic Background Music》；可用顶栏「音乐」按钮开关背景音乐，设置里分别开关操作音效与背景音乐。</li>
            <li><strong>平台：</strong>当前是电脑浏览器可运行的版本；后续会封装成 Windows 桌面程序并移植到 Android 横屏，竖屏暂不做。</li>
          </ul>
        </section>

        <section className="settings-section">
          <h3>牌义资料说明</h3>
          <p>{MEANING_SOURCE}</p>
          <p className="source-note">当前 78 张牌义为原型整理版（v0.3），还没有完成逐条页码核对；正式发布前会建立独立的资料来源记录表，对未核实条目明确标注“待整理”。</p>
        </section>

        <section className="settings-section">
          <h3>数据保存在哪里</h3>
          <p>未完成的占卜、历史记录、笔记、收藏、牌组与桌面方案都保存在当前浏览器的本地存储中，不会自动上传到任何服务器。API 接口地址与模型名保存在本地存储，API 密钥只保存在内存 / sessionStorage，关闭标签页即清除。清理浏览器站点数据会清空这些内容。</p>
        </section>
      </div>
    </Modal>
  );
}
