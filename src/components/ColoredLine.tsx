import React from 'react';

export interface ColoredLineProps {
    color: string;
    height: number | string;
}

const ColoredLine: React.FC<ColoredLineProps> = ({ color, height }) => (
    <hr
        style={{
            color,
            backgroundColor: color,
            height,
            margin: 0,
            border: 'none',
        }}
    />
);

export default ColoredLine;
