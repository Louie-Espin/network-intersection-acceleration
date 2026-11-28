"use client";

type CheckboxProps = {
    text: string
    value: boolean,
    onChange: (bool: boolean) => void,
}

const Checkbox = ({ text, value, onChange }: CheckboxProps) => {
    return (
        <label className="flex items-center justify-between gap-2">
            { text }
            <input type="checkbox" checked={value}
                   onChange={event => onChange(event.target.checked)} />
        </label>
    )
}

export default Checkbox;