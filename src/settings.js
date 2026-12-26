const el = (id) => document.getElementById(id);
const descriptions = {
  easy: '从还没射击过的格子里随机选择一个目标。',
  normal: '命中后搜索上下左右的相邻格，直到击沉舰船。',
  hard: '根据未沉舰船的长度与已知弹着点，优先射击可能性高的格子。',
  duo: '两人共用一台设备。依次完成布阵，之后每次射击结束都会遮挡屏幕。',
};
const keys = ['fast', 'sound', 'voice', 'shake', 'flash'];
const prefKey = 'naval-gambit:preferences:v1';
export function preferences(reduced) {
  const settings = { mode: 'easy', sound: true, voice: true, flash: !reduced, shake: !reduced, fast: reduced };
  try {
    const data = JSON.parse(localStorage.getItem(prefKey));
    if (data) {
      for (const key of keys) if (typeof data[key] === 'boolean') settings[key] = data[key];
      if (Object.hasOwn(descriptions, data.mode)) settings.mode = data.mode;
    }
  } catch {} // Safari private sessions can disallow storage.
  return settings;
}

export function bindSettings(settings, combat, guide) {
  const dialog = el('options');
  const choices = [...dialog.querySelectorAll('button[data-mode]')];
  const { audio, cancel, paint, restart } = combat.ui;
  let mode;
  function display() {
    el('game').toggleAttribute('data-fast', settings.fast);
    el('modeLabel').textContent = choices.find((b) => b.dataset.mode === settings.mode).textContent;
  }
  function needsReset() {
    // A private solo formation must not carry into shared-device play.
    const changingPlayers = (mode === 'duo') !== combat.duo;
    return (
      mode !== settings.mode &&
      (combat.game !== null || combat.first !== null || (changingPlayers && combat.state.fleet.some(Boolean)))
    );
  }
  function select(value) {
    mode = value;
    for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    el('description').textContent = descriptions[mode];
    el('modeWarning').hidden = !needsReset();
    el('apply').textContent = needsReset() ? '切换并重新开始' : '应用设置';
  }
  el('settings').onclick = () => {
    cancel();
    select(settings.mode);
    for (const k of keys) el(k).checked = settings[k];
    dialog.showModal();
  };
  el('helpSettings').onclick = guide;
  el('dismissSettings').onclick = () => dialog.close();
  for (const b of choices) b.onclick = () => select(b.dataset.mode);
  el('apply').onclick = () => {
    const reset = needsReset();
    for (const k of keys) settings[k] = el(k).checked;
    settings.mode = mode;
    try {
      localStorage.setItem(prefKey, JSON.stringify(settings));
    } catch {}
    dialog.close();
    display();
    audio.apply();
    if (reset) restart();
    else {
      combat.state.armed = settings.fast && !!combat.state.target;
      paint();
    }
  };
  display();
}
