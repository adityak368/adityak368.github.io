import React from 'react';

export interface CardProps {
    title: string;
    subtitle: string;
    location?: string;
    imgUrl?: string;
    linkUrl?: string;
    description: React.ReactNode;
}

const handleImageError = (
    event: React.SyntheticEvent<HTMLImageElement>
): void => {
    event.currentTarget.style.display = 'none';
};

const Card: React.FC<CardProps> = ({
    title,
    subtitle,
    location,
    imgUrl,
    linkUrl,
    description,
}) => (
    <div className="card">
        <a href={linkUrl || '#'}>
            {imgUrl && (
                <img
                    className="cardImg"
                    src={imgUrl}
                    alt={title}
                    onError={handleImageError}
                />
            )}
        </a>
        <div style={{ margin: '10px 10px 0px 0px' }}>
            <h4 style={{ margin: '0px' }}>
                <strong>{title}</strong>
            </h4>
            <span>
                {subtitle}
                {location ? ` | ${location}` : ''}
            </span>
            {description}
        </div>
    </div>
);

export default Card;
