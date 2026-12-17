<?php

return [
    /*
     * Static imagery that ships with the frontend build (frontend/public). It is
     * indexed into the media library as read-only "site" assets so admins can
     * reuse it without re-uploading. Only the listed sub-directories are scanned.
     */
    'site_root' => env('MEDIA_SITE_ROOT', base_path('../frontend/public')),
    'site_dirs' => ['invitation'],

    /* Upload folders admins may target; anything else falls back to "uploads". */
    'folders' => ['uploads', 'marketing', 'login', 'themes', 'designs', 'invitations', 'support', 'brand'],

    /* Max upload size per kind, in kilobytes (PHP upload_max_filesize must allow it). */
    'max_kb' => [
        'image' => 10240,
        'audio' => 20480,
        'video' => 40960,
        'document' => 10240,
    ],

    'thumb_width' => 480,
];
