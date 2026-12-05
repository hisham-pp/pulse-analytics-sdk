interface AnalyticsProps {
    /** Registered app slug from your Pulse Analytics dashboard */
    appId: string;
    /** Full URL to your Pulse Analytics /api/collect endpoint */
    endpoint: string;
    /** Optional authenticated user ID from your host app */
    userId?: string | null;
    /** Optional authenticated user email */
    userEmail?: string | null;
    /** Optional custom user traits */
    userTraits?: Record<string, unknown>;
    /** Automatically track pageviews & SPA route changes (default: true) */
    trackPageviews?: boolean;
    /** Automatically track every click with element & coordinate metadata (default: true) */
    trackClicks?: boolean;
    /** Disable tracking in local dev or when opted out (default: false) */
    disabled?: boolean;
}
/** Manually track a custom event from anywhere in your app */
declare function trackEvent(eventName: string, props?: Record<string, unknown>): void;
/** Associate the current visitor with an authenticated user */
declare function identifyUser(userId: string, traits?: {
    email?: string;
    [key: string]: unknown;
}): void;
declare function Analytics({ appId, endpoint, userId, userEmail, userTraits, trackPageviews, trackClicks, disabled, }: AnalyticsProps): null;

export { Analytics, type AnalyticsProps, identifyUser, trackEvent };
