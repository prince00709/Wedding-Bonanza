<?php

declare(strict_types=1);

require dirname(__DIR__).'/vendor/autoload.php';

use OpenSpout\Common\Entity\Row;
use OpenSpout\Writer\XLSX\Writer;

$path = dirname(__DIR__, 2).DIRECTORY_SEPARATOR.'docs'.DIRECTORY_SEPARATOR.'royal-cinematic'.DIRECTORY_SEPARATOR.'ROYAL_IMPLEMENTATION_TASK_BREAKDOWN.xlsx';
$writer = new Writer;
$writer->openToFile($path);

$header = [
    'Task ID', 'Phase', 'Section', 'Description', 'Existing files affected', 'New files required',
    'Dependencies', 'Implementation instructions', 'Acceptance criteria', 'Testing requirements', 'Priority', 'Status',
];
$writer->addRow(Row::fromValues($header));

$rows = [
    ['RC-000', 'P0', 'Locks', 'Capture hero flower golden screenshots at 1440 and 390 before any UI work', 'PalaceHero.tsx, index.css', 'docs/royal-cinematic/baselines/*', '—', 'Screenshot demo after answer; store baselines; assert --flower-side 27%', 'Baselines committed', 'C3', 'P0', 'Pending'],
    ['RC-001', 'P0', 'Regression', 'Add smoke checklist for garden/minimal no cinematic class', 'GuestExperience, Themes', '—', 'RC-000', 'Document R1/R2 steps in QA; optional playwright later', 'Garden/Minimal unchanged', 'R1 R2', 'P0', 'Pending'],
    ['RC-010', 'P1', 'Boot', 'Branded atmospheric boot with progress while invitation loads', 'GuestExperience.tsx', 'components/royal/RoyalBoot.tsx', 'RC-000', 'Replace soft boot with RoyalBoot; preload call bg; crossfade to Call', 'No blank flash; Call within budget', 'J1', 'P0', 'Pending'],
    ['RC-011', 'P1', 'Director', 'Implement useRoyalFilmDirector for chapter index + refresh + cue bus', 'RoyalExperience.tsx', 'hooks/useRoyalFilmDirector.ts', 'RC-010', 'Observe data-chapter; expose goToChapter via getLenis', 'Chapter id updates on scroll', 'N1', 'P0', 'Pending'],
    ['RC-012', 'P1', 'HUD', 'Film HUD: chapter label, progress, jump to RSVP', 'RoyalExperience.tsx, index.css', 'components/royal/FilmHUD.tsx', 'RC-011', 'Show after showScroll; a11y live region throttled', 'RSVP reachable in one jump', 'N2 S10', 'P0', 'Pending'],
    ['RC-013', 'P1', 'Seam', 'Call→Hero gold veil polish without changing Call UX', 'IncomingCall.tsx, PalaceHero.tsx', '—', 'RC-000', '250ms veil overlap; keep answer path', 'C2 C1 still pass', 'C1 C2 J2', 'P1', 'Pending'],
    ['RC-020', 'P2', 'Meet', 'Finalize Meet choreography per CH-05 (parallax, clip frames, no double stagger)', 'ScrollSections.tsx', '—', 'RC-011', 'Tune ST starts; quieter float; mobile amplitude', 'S1 pass', 'S1', 'P0', 'Pending'],
    ['RC-021', 'P2', 'Story', 'Optional Our Story chapter gated by couple_story length', 'ScrollSections.tsx', '—', 'RC-020', 'data-chapter=story; line reveal; skip if short', 'Appears only when gated', 'S2', 'P1', 'Pending'],
    ['RC-022', 'P2', 'Save', 'Save The Date entrance + avoid trapping pin', 'SaveTheDate.tsx, ScrollSections.tsx', '—', 'RC-020', 'Envelope focus keyboard; no long pin', 'S3 pass', 'S3', 'P0', 'Pending'],
    ['RC-023', 'P2', 'Countdown', 'Countdown settle beat when entering view', 'SaveTheDate.tsx', '—', 'RC-022', 'One-shot scale on IO; text-only ticks', 'S4 no CLS', 'S4', 'P1', 'Pending'],
    ['RC-024', 'P2', 'Functions', 'Event chapter snap / horizontal scrub enhancement', 'FunctionsCarousel.tsx, ScrollSections.tsx', '—', 'RC-011', 'Per-event stops or improved swipe; keep CTAs', 'S7 pass', 'S7', 'P0', 'Pending'],
    ['RC-025', 'P2', 'Contacts', 'Single-rise contacts; ensure snap', 'ScrollSections.tsx', '—', 'RC-011', 'No per-card stagger', 'S9', 'S9', 'P1', 'Pending'],
    ['RC-026', 'P2', 'RSVP', 'Form-focused RSVP; never pin; deep link', 'ScrollSections.tsx', '—', 'RC-012', 'Move map out when Venue ships; keep submit API', 'S10 J8', 'S10 J8', 'P0', 'Pending'],
    ['RC-027', 'P2', 'Closing', 'Ken-burns scrub + thank-you hold', 'ScrollSections.tsx, index.css', '—', 'RC-026', 'Transform-only bg scale scrub', 'S11 visual QA', 'S11', 'P1', 'Pending'],
    ['RC-028', 'P2', 'Replay', 'Replay invitation control resets scene + scroll', 'Closing block, sceneStore', '—', 'RC-027 RC-011', 'resetScene; scrollTo 0; remount Call', 'N3 J6', 'N3', 'P1', 'Pending'],
    ['RC-030', 'P3', 'Gallery', 'Polish PhotoRing3D: inertia, captions, focus trap lightbox', 'PhotoRing3D.tsx, PhotoMemories.tsx', '—', 'RC-011', 'Match choreography CH-09; mobile DPR/planes', 'S5 S6', 'S5 S6', 'P0', 'Pending'],
    ['RC-031', 'P3', 'Gallery', 'FPS guard hot-swap to CSS carousel', 'PhotoMemories.tsx', '—', 'RC-030', 'If fps low 2s, set session flag useCss', 'Fallback seamless', 'S6 perf', 'P1', 'Pending'],
    ['RC-032', 'P3', 'Gallery', 'Generate 1024px gallery thumbs for ring textures', 'public/invitation/royal', 'scripts/gen-gallery-thumbs', 'RC-030', 'Build webp thumbs; TextureLoader prefers thumb', 'GPU memory down', 'Perf', 'P2', 'Pending'],
    ['RC-040', 'P4', 'Venue', 'Venue chapter when venues[] present; lift map from RSVP', 'ScrollSections.tsx', 'components/royal/VenueChapter.tsx', 'RC-026', 'Image reveal + embed + maps link', 'S8', 'S8', 'P0', 'Pending'],
    ['RC-041', 'P4', 'Details', 'Optional dress_code / notes list', 'ScrollSections.tsx', '—', 'RC-040', 'Gate on event fields', 'Hidden when empty', 'manual', 'P2', 'Pending'],
    ['RC-042', 'P4', 'Family', 'Optional family strip beyond Meet parents', 'ScrollSections.tsx', '—', 'RC-020', 'Gate on family length', 'S2-like gate', 'manual', 'P2', 'Pending'],
    ['RC-050', 'P5', 'Audio', 'Ringtone + answer whoosh + mute persistence', 'IncomingCall.tsx, AmbientAudio.tsx', 'public/.../audio/*', 'RC-013', 'Gesture gate; session mute key', 'A1–A4', 'A1 A2 A3 A4', 'P0', 'Pending'],
    ['RC-051', 'P5', 'Audio', 'Hero reveal pad cue via director bus', 'AmbientAudio / director', 'audio/palace-reveal.mp3', 'RC-050 RC-011', 'Play once on hero intro start if unmuted', 'No double play', 'A2', 'P1', 'Pending'],
    ['RC-060', 'P6', 'Night', 'Night grade QA + contrast AA for scroll text', 'index.css night block', '—', 'RC-020..027', 'No code fork; tune CSS only', 'J7 + contrast', 'J7', 'P0', 'Pending'],
    ['RC-070', 'P7', 'Perf', 'Implement tier heuristics + document in code comments', 'RoyalExperience, PhotoMemories', '—', 'RC-030 RC-031', 'saveData / coarse / reduced ladder', 'Perf budgets', 'Perf section', 'P0', 'Pending'],
    ['RC-071', 'P7', 'QA', 'Run full acceptance matrix; update task Status column', '—', '—', 'All prior', 'Fill test report notes', 'Sign-off checklist complete', 'All', 'P0', 'Pending'],
];

foreach ($rows as $row) {
    $writer->addRow(Row::fromValues($row));
}

$writer->close();
fwrite(STDOUT, "Wrote {$path}\n");
