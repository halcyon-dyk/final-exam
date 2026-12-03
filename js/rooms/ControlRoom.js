class ControlRoom {
  constructor(scene, panel, state, feedback) {
    this.scene = scene;
    this.panel = panel;
    this.state = state;
    this.feedback = feedback;
  }

  create() {
    const stage = this.scene.layout.stage;
    this.createBackground(stage);
    this.createObject(stage.x + stage.width * 0.16, stage.y + stage.height * 0.31, stage.width * 0.23, stage.height * 0.28, "배선 작업 안내", "메모장에 기록한 숨겨진 배선도를 확인하세요.\n전선을 선택한 뒤 연결할 단자를 선택하고, 세 전선을 모두 연결한 다음 확인을 누르세요.");
    const wireTag = this.createObject(stage.x + stage.width * 0.35, stage.y + stage.height * 0.54, stage.width * 0.14, stage.height * 0.26, "전선", "배선도를 보고 연결해야 한다.", () => this.openWirePuzzle(), true);
    wireTag.setPosition(stage.x + stage.width * 0.36, stage.y + stage.height * 0.66);
    this.monitorTag = this.createObject(stage.x + stage.width * 0.54, stage.y + stage.height * 0.30, stage.width * 0.22, stage.height * 0.28, "모니터", "", () => this.openRecordPuzzle(), true);
    this.createObject(stage.x + stage.width * 0.18, stage.y + stage.height * 0.57, stage.width * 0.24, stage.height * 0.24, "실험 기록", "", () => this.panel.showPages("실험 기록", this.state.discoverDocument("incident-records")), true);
    this.createObject(stage.x + stage.width * 0.7, stage.y + stage.height * 0.86, stage.width * 0.42, stage.height * 0.24, "시설 지도", "", () => this.panel.showPages("시설 지도", this.state.discoverDocument("facility-map")), true);
    this.doorTag = this.createObject(stage.x + stage.width * 0.9, stage.y + stage.height * 0.36, stage.width * 0.2, stage.height * 0.55, "비상문", this.doorMessage(), () => this.openDoor());
    this.refreshVisuals();
  }

  createBackground(stage) {
    this.background = this.scene.add.image(
      stage.x + stage.width / 2,
      stage.y + stage.height / 2,
      "controlBackground",
    ).setDisplaySize(stage.width, stage.height);
    this.scene.add.rectangle(stage.x + 72, stage.y + stage.height - 20, 128, 32, 0x111315, 0.9).setDepth(1);
    this.powerLamp = this.scene.add.circle(stage.x + 24, stage.y + stage.height - 20, 5, 0xb94343).setDepth(1);
    this.powerLabel = this.scene.add.text(stage.x + 82, stage.y + stage.height - 20, "", { color: "#d7d2c8", fontSize: "18px", fontFamily: "sans-serif" }).setOrigin(0.5).setDepth(1);
    this.refreshVisuals();
  }

  refreshVisuals() {
    if (!this.background) return;
    const powered = this.state.isSolved("배선");
    const open = this.state.isSolved("비상문");
    this.background.setTexture(open ? "controlDoorOpen" : powered ? "controlPowered" : "controlBackground").setDisplaySize(this.scene.layout.stage.width, this.scene.layout.stage.height);
    this.powerLamp.setFillStyle(powered ? 0xd79a32 : 0xb94343);
    this.powerLabel.setText(powered ? "전원 복구" : "전원 차단");
    this.monitorTag?.setText(this.state.isSolved("기록 복원") ? "복원 완료" : "모니터");
    if (this.monitorTag && this.scene.layout.isMobile) {
      this.monitorTag.setWordWrapWidth(66, true);
      this.monitorTag.y = Math.max(this.monitorTag.y, this.scene.layout.stage.y + this.monitorTag.height + 4);
    }
    if (this.doorTag) {
      this.doorTag.setText(open ? "열린 비상문" : "비상문");
      const stage = this.scene.layout.stage;
      this.doorTag.x = Math.min(stage.x + stage.width * 0.9, stage.x + stage.width - this.doorTag.width / 2);
    }
  }

  openWirePuzzle() {
    window.audioManager.playEffect("cable");
    if (this.state.isSolved("배선")) {
      this.panel.show("전선", "배선이 이미 연결되어 있다.");
      return;
    }
    this.panel.hide();
    new WirePuzzle(this.scene, () => {
      this.state.solvePuzzle("배선");
      this.refreshVisuals();
      this.feedback.play("전원이 복구되었다.", "powerRestore");
    });
  }

  doorMessage() {
    return this.state.isSolved("비상문") ? "지상으로 이어지는 비상문이 열렸다." : "해제 순서를 입력해야 하는 비상문이다.";
  }

  openRecordPuzzle() {
    window.audioManager.playEffect("click");
    if (!this.state.isSolved("배선")) {
      this.panel.show("모니터", "전원이 꺼져 있다. 먼저 전선을 연결해 전원을 복구하세요.");
      return;
    }
    if (this.state.isSolved("기록 복원")) {
      this.panel.showPages("복원 완료", window.gameClues["monitor-record"].pages);
      return;
    }
    this.panel.hide();
    new RecordPuzzle(this.scene, () => {
      this.state.solvedPuzzles["기록 복원"] = true;
      this.state.recordDocument("monitor-record");
      this.state.save();
      this.refreshVisuals();
      this.feedback.play("기록 무결성 확인. 보류된 수동 복구 요청을 재개합니다.\n비상문 기호 입력 장치가 활성화되었습니다.", "success", 5000);
    });
  }

  openDoor() {
    if (this.state.isSolved("비상문")) {
      this.scene.scene.start("ResultScene", { success: true });
      return;
    }
    if (!this.state.isSolved("기록 복원")) {
      this.panel.show("비상문", "배선 전원을 복구한 뒤 모니터의 기록을 복원해야 한다.");
      return;
    }
    if (!this.state.isSolved("배선") || !this.state.clueIds.includes("incident-records") || !this.state.clueIds.includes("facility-map")) {
      window.audioManager.playEffect("metal");
      this.panel.show("비상문", "전원을 복구하고 실험 기록과 시설 지도를 조사해야 한다.");
      return;
    }
    window.audioManager.playEffect("click");
    this.panel.hide();
    const puzzle = new SequencePuzzle(this.scene, ["톱니", "달", "눈"], () => {
      this.state.solvePuzzle("비상문");
      this.refreshVisuals();
      this.feedback.play("비상문이 열렸다.", "doorOpen");
    });
    puzzle.inputSound = "click";
  }

  createObject(x, y, width, height, label, message, onInspect, opensDialog = false) {
    const object = this.scene.add.rectangle(x, y, width, height, 0xd79a32, 0.01).setInteractive({ useHandCursor: true });
    const tag = this.scene.add.text(x, y - height / 2 - 4, label, {
      color: "#d7d2c8", backgroundColor: "#30363a", fontFamily: "sans-serif", fontSize: "18px",
      padding: { left: 6, right: 6, top: 3, bottom: 3 },
    }).setOrigin(0.5, 1).setAlpha(0.8).setDepth(1).setInteractive({ useHandCursor: true });
    const stage = this.scene.layout.stage;
    if (label === "배선 작업 안내" && this.scene.layout.isMobile) tag.setWordWrapWidth(90, true);
    tag.x = Phaser.Math.Clamp(tag.x, stage.x + tag.width / 2, stage.x + stage.width - tag.width / 2);
    tag.y = Math.max(tag.y, stage.y + tag.height + 4);
    const refreshStatus = window.createObjectStatus(this.scene, this.state, tag, label);
    tag.on("pointerdown", () => object.emit("pointerdown"));
    [object, tag].forEach(target => {
      target.on("pointerover", () => tag.setAlpha(1));
      target.on("pointerout", () => tag.setAlpha(0.8));
    });
    object.on("pointerdown", () => {
      if (["배선 작업 안내", "실험 기록", "시설 지도"].includes(label)) window.audioManager.playEffect("paper");
      if (!opensDialog) this.panel.show(label, message);
      onInspect?.();
      refreshStatus();
    });
    return tag;
  }
}

window.ControlRoom = ControlRoom;
