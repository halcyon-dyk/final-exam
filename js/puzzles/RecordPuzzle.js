class RecordPuzzle {
  constructor(scene, onSuccess) {
    this.scene = scene;
    this.onSuccess = onSuccess;
    this.input = [];
    this.selected = "A";
    this.elements = [];
    const { width, height } = scene.scale;
    const w = Math.min(560, width - 20), h = Math.min(580, height - 20);
    const x = width / 2, top = (height - h) / 2;
    this.add(scene.add.rectangle(x, height / 2, w, h, 0x111315).setStrokeStyle(2, 0xd79a32));
    this.text(x, top + 30, "모니터 기록 복원", 22, "#d79a32");
    this.order = this.text(x, top + 72, "");
    const tabWidth = (w - 58) / 4;
    this.tabs = window.monitorFragments.map((fragment, index) => this.button(
      x - w / 2 + 20 + tabWidth / 2 + index * (tabWidth + 6), top + 122, tabWidth, fragment.id,
      () => { this.selected = fragment.id; this.refresh(); },
    ));
    this.body = this.text(x, top + 160, "");
    this.body.setOrigin(0.5, 0).setWordWrapWidth(w - 40, true);
    this.placeLabel = this.button(x, top + h - 167, w - 40, "", () => this.place());
    this.message = this.text(x, top + h - 123, "조각을 읽고 문맥이 이어지게 배치하세요.");
    this.message.setWordWrapWidth(w - 32, true);
    this.button(x - 66, top + h - 82, 120, "한 칸 지우기", () => { this.input.pop(); this.refresh(); });
    this.button(x + 66, top + h - 82, 120, "초기화", () => { this.input = []; this.refresh(); });
    this.button(x - 64, top + h - 36, 104, "닫기", () => this.destroy());
    this.button(x + 64, top + h - 36, 104, "복원 확인", () => this.check());
    window.fitDialog(scene, this.elements);
    this.refresh();
  }

  add(element) { element.setDepth(200); this.elements.push(element); return element; }
  text(x, y, value, size = 18, color = "#d7d2c8") {
    return this.add(this.scene.add.text(x, y, value, { fontFamily: "sans-serif", fontSize: `${size}px`, color, align: "center" }).setOrigin(0.5));
  }
  button(x, y, width, label, action) {
    const primary = label === "복원 확인";
    const button = this.add(this.scene.add.rectangle(x, y, width, 44, primary ? 0xd79a32 : 0x30363a).setStrokeStyle(2, 0xd79a32).setInteractive({ useHandCursor: true }));
    button.on("pointerdown", () => { window.audioManager.playEffect("click"); action(); });
    const text = this.text(x, y, label, 18, primary ? "#111315" : "#d7d2c8");
    text.plate = button;
    return text;
  }
  refresh() {
    this.order.setText([0, 1, 2, 3].map(index => `${index + 1}: ${this.input[index] || "_"}`).join("   "));
    this.body.setText(window.monitorFragments.find(fragment => fragment.id === this.selected).text);
    this.tabs.forEach(tab => {
      const selected = tab.text === this.selected;
      tab.setColor(selected ? "#111315" : "#d7d2c8");
      tab.plate.setFillStyle(selected ? 0xd79a32 : 0x30363a);
    });
    this.placeLabel.setText(this.input.includes(this.selected) ? `${this.selected} · 이미 배치한 조각` : `${this.selected} · 다음 칸에 넣기`);
    this.message?.setText("조각을 읽고 문맥이 이어지게 배치하세요.");
  }
  place() {
    if (this.input.includes(this.selected)) { this.message.setText("각 조각은 한 번만 배치할 수 있습니다."); return; }
    if (this.input.length < 4) this.input.push(this.selected);
    this.refresh();
  }
  check() {
    if (this.input.join("") !== "BADC") {
      this.message.setText(this.input.length < 4 ? "네 조각을 모두 배치하세요." : "문맥이 이어지지 않습니다. 연결 대상을 다시 살펴보세요.");
      window.audioManager.playEffect("error");
      return;
    }
    this.destroy();
    this.onSuccess();
  }
  destroy() { this.elements.forEach(element => element.destroy()); }
}

window.RecordPuzzle = RecordPuzzle;
