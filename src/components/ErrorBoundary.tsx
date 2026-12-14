import React from 'react';
import Message from './Message';

export interface ErrorBoundaryProps {
    children: React.ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    errorMessage: string;
}

class ErrorBoundary extends React.Component<
    ErrorBoundaryProps,
    ErrorBoundaryState
> {
    state: ErrorBoundaryState = {
        hasError: false,
        errorMessage: '',
    };

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return {
            hasError: true,
            errorMessage: error?.message || 'An unexpected error occurred.',
        };
    }

    handleReset = (): void => {
        this.setState({ hasError: false, errorMessage: '' });
    };

    render(): React.ReactNode {
        if (this.state.hasError) {
            return (
                <div className="app">
                    <Message
                        title="Oops, something went wrong"
                        description="The page encountered an unexpected error while rendering."
                        details={this.state.errorMessage}
                        onRetry={this.handleReset}
                    />
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
