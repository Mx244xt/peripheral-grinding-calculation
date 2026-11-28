type Props = {
  label: string;
  anser: string;
  description: string;
}

function Text({ label, anser, description }: Props) {
  // 計算結果が "NaNmm" や "Infinitymm" のような非数値文字列の場合は「計算できません。」と表示する
  const isIncalculable = anser.includes("NaN") || anser.includes("Infinity");
  return (
    <div className="flex flex-col items-start pl-3 pr-3 mt-1 sm:mt-3">
      <label htmlFor={label} className="mt-2 text-lg text-gray-700 dark:text-gray-200">{label}</label>
      <label className="block w-full px-4 py-2 mt-1 text-gray-500 bg-gray-200 dark:bg-gray-800 dark:text-gray-300">{isIncalculable ? "計算できません。" : anser}</label>
      <label htmlFor={description} className="text-gray-700 dark:text-gray-200">{description}</label>
    </div>
  )
}

export default Text
