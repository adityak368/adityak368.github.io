import React from 'react';
import type { NewsArticle } from '../types/news';

export interface NewsDisplayProps {
    article: NewsArticle | null | undefined;
}

const handleImageError = (
    event: React.SyntheticEvent<HTMLImageElement>
): void => {
    event.currentTarget.style.display = 'none';
};

const NewsDisplay: React.FC<NewsDisplayProps> = ({ article }) => {
    if (!article || !article.title) {
        return null;
    }

    const image = Array.isArray(article.multimedia)
        ? article.multimedia.find(
              (item) => Boolean(item && item.type === 'image' && item.url)
          )
        : undefined;

    return (
        <div className="newsDisplay">
            <h1 className="newsDisplayTitle">{article.title}</h1>
            <p className="newsDisplayAuthor">
                {article.byline || ''} {article.published_date || ''}
            </p>
            {image && (
                <img
                    src={image.url}
                    alt={article.title}
                    onError={handleImageError}
                />
            )}
            <p className="newsDisplayDescription">{article.abstract || ''}</p>
            {article.url && <a href={article.url}>Read More</a>}
        </div>
    );
};

export default NewsDisplay;
