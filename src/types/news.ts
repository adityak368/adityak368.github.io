export interface NewsMultimedia {
    url: string;
    type: string;
    format?: string;
    height?: number;
    width?: number;
    caption?: string;
}

export interface NewsArticle {
    title: string;
    abstract?: string;
    url?: string;
    byline?: string;
    published_date?: string;
    multimedia?: NewsMultimedia[] | null;
}

export interface NytTopStoriesResponse {
    status: string;
    results?: NewsArticle[];
}
