import React, { useCallback, useEffect, useRef, useState } from 'react';
import ColoredLine from './components/ColoredLine';
import Message from './components/Message';
import Loader from './components/Loader';
import Card from './components/Card';
import NewsDisplay from './components/NewsDisplay';
import type { NewsArticle } from './types/news';

const NYT_WORLD_RSS_URL =
    'https://rss.nytimes.com/services/xml/rss/nyt/World.xml';
const FETCH_TIMEOUT_MS = 10000;
const DC_NAMESPACE = 'http://purl.org/dc/elements/1.1/';
const MEDIA_NAMESPACE = 'http://search.yahoo.com/mrss/';

const pickRandomArticles = (
    articles: NewsArticle[],
    count: number
): NewsArticle[] => {
    if (!Array.isArray(articles) || articles.length === 0) {
        return [];
    }
    const pool = [...articles];
    const selected: NewsArticle[] = [];
    while (selected.length < count && pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length);
        selected.push(pool.splice(idx, 1)[0]);
    }
    return selected;
};

const getTagText = (parent: Element, tagName: string): string =>
    parent.getElementsByTagName(tagName)[0]?.textContent?.trim() ?? '';

const formatPublishedDate = (rawDate: string): string => {
    if (!rawDate) {
        return '';
    }
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? rawDate : parsed.toDateString();
};

const parseNytRssFeed = (xmlText: string): NewsArticle[] => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    if (doc.querySelector('parsererror')) {
        throw new Error('Unable to parse the NYT RSS feed.');
    }

    const items = Array.from(doc.getElementsByTagName('item'));
    const articles: NewsArticle[] = [];

    for (const item of items) {
        const title = getTagText(item, 'title');
        if (!title) {
            continue;
        }

        const creatorNode =
            item.getElementsByTagNameNS(DC_NAMESPACE, 'creator')[0] ??
            item.getElementsByTagName('dc:creator')[0];
        const creator = creatorNode?.textContent?.trim() ?? '';
        const byline = creator
            ? creator.startsWith('By ')
                ? creator
                : `By ${creator}`
            : '';

        const mediaNode =
            item.getElementsByTagNameNS(MEDIA_NAMESPACE, 'content')[0] ??
            item.getElementsByTagName('media:content')[0];
        const mediaUrl = mediaNode?.getAttribute('url') ?? '';
        const mediaType = mediaNode?.getAttribute('medium') ?? 'image';

        articles.push({
            title,
            abstract: getTagText(item, 'description'),
            url: getTagText(item, 'link'),
            byline,
            published_date: formatPublishedDate(getTagText(item, 'pubDate')),
            multimedia:
                mediaUrl && mediaType === 'image'
                    ? [{ url: mediaUrl, type: 'image' }]
                    : null,
        });
    }

    return articles;
};

const fetchNews = async (signal: AbortSignal): Promise<NewsArticle[]> => {
    const response = await fetch(NYT_WORLD_RSS_URL, { signal });
    if (!response.ok) {
        throw new Error(
            `News service responded with status ${response.status}`
        );
    }
    const xmlText = await response.text();
    return parseNytRssFeed(xmlText);
};

const hideOnImageError = (
    event: React.SyntheticEvent<HTMLImageElement>
): void => {
    event.currentTarget.style.display = 'none';
};

interface NewsState {
    isLoading: boolean;
    isNewsFetchError: boolean;
    errorDetails: string;
    articles: NewsArticle[] | null;
    featuredArticle: NewsArticle | null;
    additionalArticles: NewsArticle[];
}

const INITIAL_NEWS_STATE: NewsState = {
    isLoading: true,
    isNewsFetchError: false,
    errorDetails: '',
    articles: null,
    featuredArticle: null,
    additionalArticles: [],
};

const App: React.FC = () => {
    const [newsState, setNewsState] = useState<NewsState>(INITIAL_NEWS_STATE);
    const [isResumeHighlighted, setIsResumeHighlighted] = useState(false);
    const resumeRef = useRef<HTMLDivElement>(null);
    const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const abortControllerRef = useRef<AbortController | null>(null);
    const isMountedRef = useRef(true);

    const scrollToResumeDetails = useCallback(
        (event: React.MouseEvent<HTMLAnchorElement>): void => {
            event.preventDefault();
            if (resumeRef.current) {
                resumeRef.current.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                });
            }
            if (window.location.hash !== '#resumeDetails') {
                window.history.replaceState(null, '', '#resumeDetails');
            }
            setIsResumeHighlighted(true);
            if (highlightTimerRef.current !== null) {
                clearTimeout(highlightTimerRef.current);
            }
            highlightTimerRef.current = setTimeout(() => {
                setIsResumeHighlighted(false);
            }, 1500);
        },
        []
    );

    const cleanupPendingRequests = useCallback((): void => {
        if (loadTimerRef.current !== null) {
            clearTimeout(loadTimerRef.current);
            loadTimerRef.current = null;
        }
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
    }, []);

    const loadNews = useCallback(async (): Promise<void> => {
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
            const results = await fetchNews(controller.signal);
            if (!isMountedRef.current) {
                return;
            }

            if (Array.isArray(results) && results.length > 0) {
                const picked = pickRandomArticles(results, 4);
                setNewsState({
                    isLoading: false,
                    isNewsFetchError: false,
                    errorDetails: '',
                    articles: results,
                    featuredArticle: picked[0] ?? null,
                    additionalArticles: picked.slice(1),
                });
            } else {
                setNewsState({
                    isLoading: false,
                    isNewsFetchError: true,
                    errorDetails:
                        'No news articles were returned by the service.',
                    articles: null,
                    featuredArticle: null,
                    additionalArticles: [],
                });
            }
        } catch (error: unknown) {
            if (!isMountedRef.current) {
                return;
            }
            const err = error instanceof Error ? error : null;
            const message =
                err && err.name === 'AbortError'
                    ? 'The request timed out while fetching breaking news.'
                    : err?.message || 'Unable to reach the news service.';

            setNewsState({
                isLoading: false,
                isNewsFetchError: true,
                errorDetails: message,
                articles: null,
                featuredArticle: null,
                additionalArticles: [],
            });
        } finally {
            clearTimeout(timeoutId);
            if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
            }
        }
    }, []);

    const scheduleNewsLoad = useCallback((): void => {
        cleanupPendingRequests();
        setNewsState((prev) => ({
            ...prev,
            isLoading: true,
            isNewsFetchError: false,
            errorDetails: '',
        }));

        loadTimerRef.current = setTimeout(() => {
            void loadNews();
        }, 1000);
    }, [cleanupPendingRequests, loadNews]);

    useEffect(() => {
        isMountedRef.current = true;
        scheduleNewsLoad();

        return () => {
            isMountedRef.current = false;
            cleanupPendingRequests();
            if (highlightTimerRef.current !== null) {
                clearTimeout(highlightTimerRef.current);
                highlightTimerRef.current = null;
            }
        };
    }, [cleanupPendingRequests, scheduleNewsLoad]);

    const {
        isLoading,
        isNewsFetchError,
        errorDetails,
        articles,
        featuredArticle,
        additionalArticles,
    } = newsState;

    const hasNews =
        !isNewsFetchError && Array.isArray(articles) && articles.length > 0;

    const renderNewsError = (): React.ReactNode => (
        <Message
            title="Oops, something went wrong"
            description="I could not get the latest breaking news!. But fear not as i am hard at work looking into what just happenned!"
            details={errorDetails}
            onRetry={scheduleNewsLoad}
        />
    );

    return (
        <div className="app">
            <header className="header">
                <div id="logoContainer">
                    <div id="quoteOfTheDay">
                        <h5>
                            "You can do anything you set your mind to" - Eminem
                        </h5>
                    </div>
                    <img
                        className="logo"
                        src="https://howlround.com/sites/default/files/2018-11/nyt.png"
                        alt="The New York Times"
                        onError={hideOnImageError}
                    />
                </div>
                <ColoredLine color="black" height={0.5} />
                <div className="headerInfo">
                    <div
                        className="headerInfoItem"
                        style={{ marginRight: 'auto' }}
                    >
                        VOL. CLXII... No. 1993
                    </div>
                    <div className="headerInfoItem" style={{ margin: 'auto' }}>
                        © {new Date().getFullYear()} The New York Times
                    </div>
                    <div className="headerInfoItem" style={{ margin: 'auto' }}>
                        NEW YORK, {new Date().toDateString().toUpperCase()}
                    </div>
                    <div
                        className="headerInfoItem"
                        style={{ marginLeft: 'auto' }}
                    >
                        $1
                    </div>
                </div>
                <ColoredLine color="black" height={1.5} />
            </header>

            <div className="headlineContainer">
                <div id="resumeIntro">
                    <div>
                        <h3 className="heading">CLASSIFIEDS</h3>
                        <ColoredLine color="white" height={1.5} />
                        <div style={{ padding: '5px' }}>
                            <h5 style={{ margin: '5px 0px' }}>FOR HIRE!</h5>
                            <p>
                                <strong>
                                    Lead / Staff Software Engineer / Engineering
                                    Manager
                                </strong>
                            </p>
                            <p>
                                An Accomplished Engineer and Leader with 12+
                                years of skin in the game building
                                high-performance enterprise applications and
                                scalable systems is available for hire in just 3
                                months notice. He has a proven track record of
                                leading cross-functional teams, executing major
                                system migrations, and driving product
                                innovation from concept to production across
                                some of the top companies in the world. Reach
                                him today at{' '}
                                <a href="mailto:adityak368@gmail.com">
                                    adityak368@gmail.com
                                </a>{' '}
                                or via{' '}
                                <a
                                    className="socialLink"
                                    href="https://linkedin.com/in/aditya-k-b896165a"
                                >
                                    <i
                                        className="fa-brands fa-linkedin socialIcon"
                                        aria-hidden="true"
                                    />
                                    LinkedIn
                                </a>
                                . Get to know him{' '}
                                <a
                                    href="#resumeDetails"
                                    onClick={scrollToResumeDetails}
                                >
                                    here
                                </a>{' '}
                                (
                                <a href="https://drive.google.com/file/d/1_BoAl31hHRVVS2W8mj9hzLd7GMyi0J7w/view?usp=drive_link">
                                    Resume
                                </a>
                                ).
                            </p>
                        </div>
                    </div>
                </div>

                <div id="newsHeadlines">
                    {isLoading ? (
                        <Loader />
                    ) : !hasNews || !featuredArticle ? (
                        renderNewsError()
                    ) : (
                        <NewsDisplay article={featuredArticle} />
                    )}
                </div>
            </div>

            <div
                ref={resumeRef}
                id="resumeDetails"
                className={isResumeHighlighted ? 'is-highlighted' : undefined}
            >
                <h3 className="heading">ADVERTISEMENTS</h3>
                <div style={{ padding: '5px' }}>
                    <h3>Meet Aditya!</h3>
                    <p>
                        Aditya loves to build complex software. He has worked in
                        software development for 12+ years. He does not limit
                        himself to any particular domain/component/tech stack
                        and considers himself a{' '}
                        <strong>generalist and language agnostic</strong> and
                        also a <strong>full stack engineer</strong>. He also
                        likes to solve algorithmic problems. He likes to
                        optimize the code he writes and also come up with good
                        designs. He does whatever it takes to get the job done.
                    </p>
                    <p>
                        He is also an Engineering leader. He has experience
                        leading projects from initiation to delivery and has
                        developed applications for mobile/desktop/web and has
                        good idea about the end to end ecosystem.
                    </p>
                    <h4>
                        Thats all good, but where has he worked till now? and
                        what has he done?
                    </h4>
                    <ul className="nobullets">
                        <li>
                            <Card
                                title="Senior Software Development Engineer @ Amazon"
                                subtitle="June 2022 - Present"
                                location="Berlin, Germany"
                                imgUrl="https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg"
                                linkUrl="https://www.amazon.com/"
                                description={
                                    <p>
                                        He drives architecture, cross-team
                                        alignment, and operational stability
                                        for{' '}
                                        <a href="https://developer.amazon.com/fire-tv">
                                            FireTV
                                        </a>{' '}
                                        system applications (Keyboard, Legal
                                        &amp; Compliance, Parental Controls, and
                                        Settings). He led a major Settings UI
                                        refresh with a modular, multi-OS
                                        architecture—even trimming APK binary
                                        size by 80% for low-memory devices to
                                        boost memory footprint and launch times.
                                        He also scaled apps for new markets and
                                        EU Digital Markets Act (DMA) compliance,
                                        took Settings Search from a hackathon
                                        idea to production alongside new device
                                        launches, and mentored engineers across
                                        teams.
                                    </p>
                                }
                            />
                            <Card
                                title="Senior / Lead Software Developer @ SmartRecruiters (SAP Company)"
                                subtitle="Nov 2021 - May 2022"
                                location="Berlin, Germany"
                                imgUrl="https://www.smartrecruiters.com/wp-content/uploads/cropped-web-app-manifest-192x192-1-192x192.png"
                                linkUrl="https://www.smartrecruiters.com"
                                description={
                                    <p>
                                        In SmartRecruiters he led a team of 3
                                        engineers driving the frontend
                                        development and JS-to-TS migration of
                                        the{' '}
                                        <a href="https://www.smartrecruiters.com/recruiting-software/smartpal/">
                                            SmartPal
                                        </a>{' '}
                                        Chatbot. He owned the technical roadmap,
                                        sprint planning, risk mitigation, and
                                        stakeholder milestones, while
                                        modernizing the codebase through
                                        refactoring, modularization,
                                        unit/integration testing frameworks, and
                                        clear technical documentation.
                                    </p>
                                }
                            />
                            <Card
                                title="Senior Software Developer @ TeamViewer"
                                subtitle="May 2018 - June 2021"
                                location="Karlsruhe, Germany"
                                imgUrl="https://static.teamviewer.com/resources/2019/07/TeamViewer_Logo_512x512.png"
                                linkUrl="https://www.teamviewer.com"
                                description={
                                    <>
                                        <p>
                                            He delivered enterprise security
                                            features for{' '}
                                            <a href="https://www.teamviewer.com/en/teamviewer-tensor/">
                                                TeamViewer Tensor
                                            </a>
                                            , primarily working on the web
                                            portal built with React/Typescript
                                            and C#, as well as the{' '}
                                            <a href="https://www.teamviewer.com/en/">
                                                TeamViewer
                                            </a>{' '}
                                            client written in C++. He also built
                                            a custom device emulator to
                                            accelerate automated testing
                                            pipelines and streamline internal
                                            developer workflows, alongside
                                            mentoring juniors.
                                        </p>
                                        <p>
                                            List of released features:{' '}
                                            <a href="https://www.teamviewer.com/en/teamviewer-tensor/comprehensive-activity-logging/">
                                                Auditability
                                            </a>
                                            ,{' '}
                                            <a href="https://www.teamviewer.com/en/teamviewer-tensor/conditional-access/">
                                                Conditional Access
                                            </a>
                                            ,{' '}
                                            <a href="https://www.teamviewer.com/en/custom-modules/">
                                                Custom Modules
                                            </a>
                                            ,{' '}
                                            <a href="https://www.teamviewer.com/en/features/automated-mass-deployment/">
                                                Mass Deployment
                                            </a>{' '}
                                            and Assignment
                                        </p>
                                    </>
                                }
                            />
                            <Card
                                title="Software Engineer @ Intel"
                                subtitle="Feb 2017 - Apr 2018"
                                location="Bangalore, India"
                                imgUrl="https://upload.wikimedia.org/wikipedia/commons/8/85/Intel_logo_2023.svg"
                                linkUrl="https://www.intel.com"
                                description={
                                    <p>
                                        At Intel he worked on the{' '}
                                        <a href="https://androidmtk.com/download-intel-phone-flash-tool">
                                            Platform Flash Tool
                                        </a>{' '}
                                        in C++/Qt to flash firmware onto Intel
                                        Android, IOT, and PC platforms across
                                        all major OS. He also developed an
                                        end-to-end web portal to automate power
                                        consumption and performance testing on
                                        embedded devices and tablets, complete
                                        with a custom test scheduler and client
                                        streaming real-time analytics to
                                        central dashboards.
                                    </p>
                                }
                            />
                            <Card
                                title="Software Design Engineer 2 @ Tektronix"
                                subtitle="Jul 2014 - Feb 2017"
                                location="Bangalore, India"
                                imgUrl="https://prnewswire2-a.akamaihd.net/p/1893751/sp/189375100/thumbnail/entry_id/0_kv1rkiwk/def_height/2700/def_width/2700/version/100012/type/1"
                                linkUrl="https://www.tektronix.com"
                                description={
                                    <p>
                                        During his time in Tektronix Aditya was
                                        involved in multiple projects. Most
                                        notable are building the complete
                                        software running on{' '}
                                        <a href="https://in.tek.com/oscilloscope/tbs2000-basic-oscilloscope">
                                            TBS200 series
                                        </a>{' '}
                                        oscilloscopes from scratch, engineering
                                        a full-stack lab management platform for
                                        real-time experiment data, and
                                        implementing proprietary-protocol socket
                                        streaming to feed live oscilloscope data
                                        into interactive web apps (plus Mobile
                                        App Development and prototyping). It was
                                        his first company and he learned a lot
                                        during this time.
                                    </p>
                                }
                            />
                        </li>
                    </ul>

                    <h4>
                        Cool. But the position needs a speciality and i do not
                        know if he has any experience with our stack.
                    </h4>
                    <p>
                        Aditya has led projects across SmartRecruiters and
                        Amazon and is comfortable across{' '}
                        <strong>
                            TypeScript, JavaScript, Node.js, Go, Java, C++/Qt
                            and Rust
                        </strong>
                        . On the frontend and web side he works with{' '}
                        <strong>
                            React, Redux, Next.js, GraphQL, ElectronJS and
                            HTML5/CSS3
                        </strong>{' '}
                        (this site is written in React + TypeScript). For cloud
                        and data he builds with{' '}
                        <strong>
                            AWS, Azure, Microservices, Kubernetes, Docker,
                            DynamoDB, MongoDB, Cassandra, PostgreSQL and Redis
                        </strong>
                        , backed by his C++/Qt roots from Tektronix and Intel,
                        Java from Amazon and Android apps (10 apps in Google
                        Play Store), and Go/Rust from projects.
                    </p>
                    <p>
                        He is also familiar with Git, CI/CD, Jenkins, JIRA,
                        Bitbucket, RESTful APIs, Sockets and agile processes,
                        following Scrum for his day to day activities.
                    </p>

                    <h4>Nice. What but did he study?</h4>
                    <p>
                        He has a Bachelor of Engineering in Electronics and
                        Communication from PES University, Bangalore, India
                        (June 2010 - June 2014). His CGPA was 9.03/10.
                    </p>

                    <h4>
                        Awesome. I have one last question. Why should we hire
                        him?
                    </h4>
                    <p>He is the right guy in your team if you want</p>
                    <ul>
                        <li>
                            An experienced engineer who is passionate about
                            software development and loves to solve challenging
                            problems.
                        </li>
                        <li>
                            Someone who knows how to manage releases, meet
                            deadlines, deal with technical debt, mentor juniors
                            and develop quality software.
                        </li>
                        <li>
                            Hardworking and dedicated individual who is open to
                            learning and can get stuff done.
                        </li>
                        <li>
                            A partner in crime to travel, play
                            badminton/volleyball watch MMA or go to an Eminem
                            concert.
                        </li>
                    </ul>

                    <h4>
                        Have a look at his works @{' '}
                        <a href="https://github.com/adityak368">Github</a>,{' '}
                        <a href="https://play.google.com/store/apps/developer?id=Aditya+K&hl=en_IN">
                            Google Play
                        </a>{' '}
                        and connect on{' '}
                        <a
                            className="socialLink"
                            href="https://linkedin.com/in/aditya-k-b896165a"
                        >
                            <i
                                className="fa-brands fa-linkedin socialIcon"
                                aria-hidden="true"
                            />
                            LinkedIn
                        </a>
                    </h4>
                </div>
            </div>

            {isLoading ? (
                <Loader />
            ) : !hasNews || additionalArticles.length === 0 ? (
                renderNewsError()
            ) : (
                <div id="additionalNews">
                    {additionalArticles.map((article, index) => (
                        <NewsDisplay
                            key={article.url || index}
                            article={article}
                        />
                    ))}
                </div>
            )}

            <footer className="footer">
                Powered by The New York Times RSS
            </footer>
        </div>
    );
};

export default App;
