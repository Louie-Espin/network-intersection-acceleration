"use client";

import { ChangeEvent } from "react";

type SelectProps<T = string> = {
    id: string,
    label: string,
    value: T,
    options: { label: string, value: string }[]
    onChange: (value: T) => void,
}

function Select<T = string>({ id, label, value, options, onChange }: SelectProps<T>) {

    return (
        <div className="flex flex-col items-start justify-center w-full h-auto">
            {label && <label htmlFor={id}>{label}</label>}
            <select
                className="p-1 rounded-lg border border-solid border-white w-full"
                onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value as T)}
                id={id} name={id} value={String(value)}
            >
                {options.map(({ label, value }) => (
                    <option key={label} value={value}>
                        {label}
                    </option>
                ))}
            </select>
        </div>
    );
}

export default Select;