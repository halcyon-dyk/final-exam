// Existing save data determines the PC room's discovery badges.
window.createObjectStatus = function(scene, state, tag, label) {
  const documents = { "바닥 쪽지": "prison-note", "작업일지": "maintenance-journal", "실험 기록": "incident-records", "시설 지도": "facility-map" };
  const checks = {
    "벽 낙서": () => state.notes.includes("상자 기호 순서: 삼각형 → 원 → 사각형"),
    "볼트 조사": () => state.notes.some(note => note.startsWith("작업대 볼트 (왼쪽부터):")),
    "어두운 벽면": () => state.isSolved("배선도"),
    "손전등 본체": () => state.hasItem("손전등 본체") || state.hasItem("손전등"),
    "열린 상자": () => state.hasItem("드라이버"),
    "공구함": () => state.isSolved("공구함"),
  };
  const known = documents[label] ? () => state.clueIds.includes(documents[label]) : checks[label];
  if (!known || scene.layout.isMobile) return () => {};
  const acquisition = { "손전등 본체": "획득", "열린 상자": "드라이버 획득", "공구함": "배터리 획득" };
  const badge = scene.add.text(0, 0, acquisition[label] || "기록", {
    fontFamily: "sans-serif", fontSize: "18px", color: "#d79a32", backgroundColor: "#111315",
    padding: { left: 4, right: 4, top: 2, bottom: 2 },
  }).setOrigin(1, 0).setDepth(2);
  const refresh = () => {
    const bounds = tag.getBounds();
    badge.setPosition(bounds.right, bounds.bottom + 2).setVisible(known());
  };
  tag.once("destroy", () => badge.destroy());
  refresh();
  return refresh;
};
