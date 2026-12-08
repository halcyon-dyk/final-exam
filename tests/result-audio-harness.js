(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const check = (value, message) => { if (!value) throw Error(message); };
  const until = async fn => { for (let i = 0; !fn(); i++) { if (i > 700) throw Error('timeout'); await wait(40); } };
  try {
    await until(() => window.escapeGame?.scene.isActive('StartScene'));
    const game = window.escapeGame, state = window.gameState, calls = [];
    const original = window.audioManager.playEffect.bind(window.audioManager);
    window.audioManager.playEffect = type => { calls.push(type); original(type); };
    game.scene.getScene('StartScene').startNewGame();
    await until(() => game.scene.isActive('GameScene')); await wait(100);
    for (const success of [true, false, true]) {
      calls.length = 0;
      game.scene.getScene('GameScene').scene.start('ResultScene', { success });
      await until(() => game.scene.isActive('ResultScene')); await wait(100);
      const result = game.scene.getScene('ResultScene');
      const sound = success ? 'success' : 'failure';
      check(calls.filter(c => c === sound).length === 1, 'fresh result sound');
      const width = result.scale.width, height = result.scale.height;
      const scoreTexts = () => result.children.list.filter(e => e.type === 'Text').map(e => e.text).join('|');
      const before = scoreTexts();
      for (const offset of [-1, -2, 0]) {
        let recreated = false;
        result.events.once('create', () => { recreated = true; });
        result.scale.resize(width + offset, height);
        await until(() => recreated);
        check(result.success === success && scoreTexts() === before, 'result preserved');
        check(calls.filter(c => c === sound).length === 1, 'resize replayed result sound');
        check(!state.hasActiveSave(), 'resize recreated completed save');
      }
      result.children.list.find(e => e.input).emit('pointerdown');
      await until(() => game.scene.isActive('GameScene')); await wait(100);
      check(state.timeRemaining > 0 && state.currentRoom === '감금실', 'restart playable');
    }
    window.audioManager.playEffect = original;
    fetch('/report', { method: 'POST', body: JSON.stringify({ ok: true, width: game.scale.width, resultEntries: 3, resizeChecks: 9 }) });
  } catch (error) {
    fetch('/report', { method: 'POST', body: JSON.stringify({ ok: false, error: error.stack }) });
  }
})();
