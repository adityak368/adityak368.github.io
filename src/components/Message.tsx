import React from 'react';

export interface MessageProps {
    title: string;
    description: string;
    details?: string;
    onRetry?: () => void;
}

const Message: React.FC<MessageProps> = ({
    title,
    description,
    details,
    onRetry,
}) => (
    <div className="box content dark-mode" role="alert">
        <h1>{title}</h1>
        <p>{description}</p>
        {details && (
            <p>
                <small>{details}</small>
            </p>
        )}
        {typeof onRetry === 'function' && (
            <button type="button" className="retryButton" onClick={onRetry}>
                Try Again
            </button>
        )}
    </div>
);

export default Message;
