// YouTube generează maxresdefault.jpg doar pentru clipurile încărcate la cel puțin 720p; altfel răspunde 404
// cu un placeholder gri. Pentru aceste clipuri, siteContent.videos setează thumbnailUrl spre hqdefault.jpg.
export function videoThumbnailUrl(video: { youtubeId: string; thumbnailUrl?: string }): string {
    return video.thumbnailUrl ?? `https://img.youtube.com/vi/${video.youtubeId}/maxresdefault.jpg`;
}
