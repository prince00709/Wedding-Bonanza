<?php

declare(strict_types=1);

require dirname(__DIR__).'/vendor/autoload.php';

use OpenSpout\Common\Entity\Row;
use OpenSpout\Writer\XLSX\Writer;

$path = dirname(__DIR__, 2).DIRECTORY_SEPARATOR.'ADMIN_PANEL_TASK_TRACKER.xlsx';
$writer = new Writer;
$writer->openToFile($path);

$header = [
    'Phase', 'Task ID', 'Page/Module', 'Task description', 'Frontend work', 'Backend work',
    'Database work', 'Dependencies', 'Priority', 'Status', 'Testing status', 'Completion notes',
];
$writer->addRow(Row::fromValues($header));

$rows = [
    ['1', 'P1-01', 'Audit', 'Map frontend admin architecture', 'n/a', 'n/a', 'n/a', '-', 'P0', 'Done', 'Verified', 'frontend/src/admin tree + App routes'],
    ['1', 'P1-02', 'Audit', 'Map backend admin APIs', 'n/a', 'routes/api.php admin group', 'n/a', '-', 'P0', 'Done', 'Verified', '32 AdminApiTest assertions'],
    ['1', 'P1-03', 'Audit', 'Inspect schema + indexes', 'n/a', 'n/a', '2026_12_17_070000_admin_panel_upgrade', '-', 'P0', 'Done', 'Verified', 'EXPLAIN baselines in docs/admin-panel'],
    ['1', 'P1-04', 'Docs', 'ADMIN_PANEL_AUDIT.md', 'docs', 'docs', 'docs', 'P1-01..03', 'P0', 'Done', 'Verified', 'Deliverable'],
    ['2', 'P2-01', 'Design system', 'Tokens, kit, overlays, feedback', 'admin.css + ui/*', 'n/a', 'n/a', 'P1', 'P0', 'Done', 'Verified', 'Operate-mode SaaS shell'],
    ['2', 'P2-02', 'Shell', 'Sidebar, topbar, breadcrumbs, search, notices, profile', 'AdminShell + CommandPalette + nav', 'WorkspaceController', 'n/a', 'P2-01', 'P0', 'Done', 'Verified', 'Collapsible sidebar + permissions'],
    ['2', 'P2-03', 'Filters/Tables', 'Reusable FilterBar, DataTable, ExportMenu', 'filters.tsx DataTable.tsx', 'ListQuery + Exporter', 'indexes', 'P2-01', 'P0', 'Done', 'Verified', 'Server-side query params'],
    ['3', 'P3-01', 'Overview', 'Real KPI dashboard + date ranges', 'OverviewPage + charts', 'DashboardController', 'indexes', 'P2', 'P0', 'Done', 'Verified', 'Live DB aggregates'],
    ['3', 'P3-02', 'Invitations', 'List filters CRUD bulk export duplicate status', 'InvitationsPage + InvitationStudio', 'InvitationAdminController', 'invitations indexes', 'P2 P4', 'P0', 'Done', 'Verified', 'Export pdf/xlsx/csv'],
    ['3', 'P3-03', 'Themes', 'Gallery edit clone publish assets', 'ThemesPage', 'ThemeController', 'themes indexes', 'P2 P4', 'P0', 'Done', 'Verified', 'MediaField for art'],
    ['3', 'P3-04', 'Orders', 'Filters analytics invoice refund export', 'OrdersPage', 'OrderAdminController CommerceAdmin', 'orders indexes', 'P2', 'P0', 'Done', 'Verified', 'Invoice PDF'],
    ['3', 'P3-05', 'Customers', 'Profile timeline status export', 'CustomersPage', 'CustomerAdminController', 'customers indexes', 'P2', 'P0', 'Done', 'Verified', 'PII gated by perm'],
    ['4', 'P4-01', 'Media Library', 'Gallery search filter bulk rename delete usage guard', 'MediaLibraryPage', 'MediaController MediaService', 'media_assets meta', 'P2', 'P0', 'Done', 'Verified', 'Usage protection'],
    ['4', 'P4-02', 'Media Picker', 'Reusable picker Existing + Upload tabs', 'MediaPicker MediaField Uploader', 'MediaController UploadController', 'media_assets', 'P4-01', 'P0', 'Done', 'Verified', 'Wired across CMS pages'],
    ['5', 'P5-01', 'Designs & Pricing', 'Pricing drawer history bulk feature export', 'DesignsPage', 'DesignAdminController CommerceAdmin', 'themes commerce cols', 'P3-03', 'P0', 'Done', 'Verified', 'Orders keep old prices'],
    ['5', 'P5-02', 'Coupons', 'CRUD analytics scoping export', 'CouponsPage', 'CouponAdminController', 'coupons theme_ids', 'P2', 'P0', 'Done', 'Verified', 'Backend eligibility'],
    ['5', 'P5-03', 'Support Inbox', 'Inbox conversation assign priority reply attachments', 'SupportPage', 'SupportAdminController', 'support_replies', 'P4', 'P0', 'Done', 'Verified', 'MediaPicker attachments'],
    ['6', 'P6-01', 'Marketing Site', 'CMS sections SEO publish rollback preview', 'MarketingSitePage', 'SiteController', 'site_settings.meta', 'P4', 'P0', 'Done', 'Verified', 'Drafts private until publish'],
    ['6', 'P6-02', 'Login Page', 'Appearance editor live preview publish', 'LoginPageEditor', 'LoginAppearanceController', 'login_appearances', 'P4', 'P0', 'Done', 'Verified', 'Auth logic unchanged'],
    ['6', 'P6-03', 'Settings', 'Roles matrix audit log account', 'SettingsPage', 'AuditLogController AuthController', 'audit_logs indexes', 'P2', 'P1', 'Done', 'Verified', 'Extra system section'],
    ['7', 'P7-01', 'DB indexes', 'Additive indexes + EXPLAIN', 'n/a', 'AdminExplain', 'migration 070000', 'P1', 'P0', 'Done', 'Verified', 'docs/admin-panel/explain-after'],
    ['7', 'P7-02', 'Exports', 'Streaming PDF XLSX CSV', 'ExportMenu', 'Exporter Dompdf OpenSpout', 'n/a', 'P2', 'P0', 'Done', 'Verified', 'Chunked queries'],
    ['7', 'P7-03', 'Security', 'RBAC IDOR upload MIME mass-assign', 'permissions in UI', 'EnsureAdminPermission tests', 'n/a', 'P1', 'P0', 'Done', 'Verified', 'AdminApiTest matrix'],
    ['8', 'P8-01', 'Testing', 'Feature suite + API smoke + UI walk', 'manual browser', 'phpunit AdminApiTest', 'n/a', 'all', 'P0', 'Done', 'Verified', '32 passed / 122 assertions'],
    ['8', 'P8-02', 'Docs', 'Changelog + test report + API docs', 'docs', 'docs', 'docs', 'P8-01', 'P0', 'Done', 'Verified', 'Root ADMIN_PANEL_*.md'],
];

foreach ($rows as $row) {
    $writer->addRow(Row::fromValues($row));
}

$writer->close();
fwrite(STDOUT, "Wrote {$path}\n");
