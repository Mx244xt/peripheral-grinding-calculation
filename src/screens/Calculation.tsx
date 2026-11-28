import { useState } from "react";
import Accordion from "../components/Accordion";
import Input from "../components/Input";
import Select from "../components/Select";
import Text from "../components/Text";
import useCalc from "../hooks/useCalc";
import { clearanceAngles, cornerR, inscribedCircles, shapes, thicknesses } from "../lib/selectItems";
import WebGL from "../components/WebGL";

function Calculation() {

  const {
    dimensions,
    calc,
    handleChange,
    applyPreset,
    apexAngle,
  } = useCalc();

  // よく使うプリセット（形状・内接円・R・厚みの代表的な組み合わせ）
  const presets = [
    { name: "標準 S 9.525", shapeItem: { value: 90, value2: 90, corner: 4, firstSurface: 45 }, shapeValue: "90", inscribedcircle: "9.525", rSize: "0.4", thickness: "3.18" },
    { name: "三角 T 9.525", shapeItem: { value: 60, value2: 0, corner: 3, firstSurface: 90 }, shapeValue: "60", inscribedcircle: "9.525", rSize: "0.4", thickness: "3.18" },
    { name: "菱形 C 12.70", shapeItem: { value: 80, value2: 100, corner: 4, firstSurface: 40 }, shapeValue: "80", inscribedcircle: "12.70", rSize: "0.8", thickness: "4.76" },
    { name: "六角 W 12.70", shapeItem: { value: 80, value2: 160, corner: 6, firstSurface: 80 }, shapeValue: "80", inscribedcircle: "12.70", rSize: "0.8", thickness: "4.76" },
  ];

  // 計算履歴（この画面を開いている間の記録。最大20件）
  type HistoryEntry = { time: string; summary: string; relief: string; corner: string };
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  function recordHistory() {
    const entry: HistoryEntry = {
      time: new Date().toLocaleTimeString("ja-JP"),
      summary: `形状頂角${dimensions.shape}° / 内接円${dimensions.inscribedcircle} / R${dimensions.rSize} / 厚み${dimensions.thickness}`,
      relief: calc.reliefAngle(),
      corner: calc.cornerHeight(),
    };
    setHistory((prev) => [entry, ...prev].slice(0, 20));
  }
  const { changThickness, changInscribedcircle, changReliefAngle, changReliefAngle3, changAngleLength, changShapes, changR, changApexAngle } = handleChange;

  const [isAccordion, setAccordion] = useState({ input: false, output: false, gl: false });
  function inputAccordion() {
    setAccordion({ ...isAccordion, input: !isAccordion.input });
  }
  function outputAccordion() {
    setAccordion({ ...isAccordion, output: !isAccordion.output });
  }
  function WebGLAccordion() {
    setAccordion({ ...isAccordion, gl: !isAccordion.gl });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-3 mt-3">
        <span className="text-sm text-gray-500 dark:text-gray-300">よく使うプリセット:</span>
        {presets.map((p) => (
          <button key={p.name} type="button" onClick={() => applyPreset(p)} className="px-3 py-1 text-sm border border-gray-300 rounded-full bg-white dark:bg-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700">{p.name}</button>
        ))}
      </div>
      <Accordion label={"寸法入力"} isAccordion={isAccordion.input} changAccordion={() => inputAccordion()} >
        <Select label={"形状"} items={shapes} setValue={changShapes} defaultValue={"S"} optionSetValue={changApexAngle} />
        <Select label={"内接円"} items={inscribedCircles} setValue={changInscribedcircle} defaultValue={"9.525"} />
        <Input label={"素材内接円"} num={dimensions.materialIncircle} optionNum={(+dimensions.inscribedcircle + 0.2).toFixed(3)} setValue={handleChange.changMaterialIncircle} min={0} max={36} step={0.1} />
        <Select label={"逃げ角"} items={clearanceAngles} setValue={changReliefAngle} defaultValue={"C"} />
        <Select label={"Rサイズ"} items={cornerR} setValue={changR} defaultValue={"04"} />
        <Select label={"厚み"} items={thicknesses} setValue={changThickness} defaultValue={"03"} />
        <Select label={"3番角"} items={clearanceAngles} setValue={changReliefAngle3} defaultValue={"N"} />
        {+dimensions.reliefAngle3 > 0 && <Input label={"ランド幅"} num={dimensions.angleLength} setValue={changAngleLength} min={0} max={36} step={0.01} />}
      </Accordion>
      <Accordion label={"計算結果"} isAccordion={isAccordion.output} changAccordion={() => outputAccordion()} >
        <Text label={"2番角仕上げ寸法"} anser={calc.reliefAngle()} description="内接円 ÷ 2 × cos(逃げ角)" />
        <Text label={"素材ネガ当たり"} anser={calc.materialNegaHit()} description="(素材内接円 ÷ 2 × cos(逃げ角)) + (厚み × sin(逃げ角))" />
        <Text label={"B軸加工角度"} anser={calc.processingAngle()} description="1面目の角度を起点に、頂角の外角（180° − 頂角）を順に加えた各面の角度" />
        <Text label={"素材ポジ当たり"} anser={calc.materialPosiHit()} description="(素材内接円 ÷ 2 × cos(逃げ角))" />
        <Text label={"頂角コーナー高さ"} anser={calc.cornerHeight()} description={dimensions.shape === shapes["S"].value ? "(√2 -1) * (内接円 ÷ 2 - Rサイズ) " : dimensions.shape === shapes["T"].value ? "3 ÷ 2 × 内接円 - Rサイズ" : dimensions.shape === shapes["other"].value ? "" : "(1 ÷ sin(頂角 ÷ 2) - 1) × (内接円 ÷ 2 - Rサイズ)"} />
        {dimensions.reliefAngle3 !== "0" && dimensions.angleLength && dimensions.thickness && <Text label={"3番角仕上げ代"} anser={calc.reliefAngle3()} description="(内接円 ÷ 2 + (ランド幅 × (tan(3番角) - tan(逃げ角))) × cos(3番角)" />}
      </Accordion>
      <div className="px-3 mt-3">
        <button type="button" onClick={recordHistory} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-500">現在の結果を履歴に記録</button>
        {history.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm text-gray-700 dark:text-gray-200">
            {history.map((h, i) => (
              <li key={i} className="px-3 py-2 bg-gray-100 dark:bg-gray-800 rounded">{h.time}｜{h.summary}｜2番角仕上げ {h.relief}｜コーナー高さ {h.corner}</li>
            ))}
          </ul>
        )}
      </div>
      <Accordion label={"図形"} isAccordion={isAccordion.gl} changAccordion={() => WebGLAccordion()} gridNum={true}>
        <WebGL dimensions={dimensions} apexAngle={apexAngle}/>
      </Accordion>
    </>
  )
}

export default Calculation
