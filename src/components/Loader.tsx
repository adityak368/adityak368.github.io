import React from 'react';

const Loader: React.FC = () => (
    <div className="loader component" key="loader" aria-label="Loading">
        <div className="loader__dots">
            <span className="loader__dots__dot" />
            <span className="loader__dots__dot" />
            <span className="loader__dots__dot" />
        </div>
    </div>
);

export default Loader;
