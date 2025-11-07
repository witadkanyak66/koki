<?php
header('Content-Type: application/json; charset=utf-8');
// echo เฉพาะ JSON เท่านั้น หลีกเลี่ยงการ echo/print อื่น ๆ (เช่น warning, BOM)
echo json_encode(['items' => $rows], JSON_UNESCAPED_UNICODE);

header('Access-Control-Allow-Origin: *');
ini_set('display_errors', '0');
error_reporting(E_ALL);

function fail($msg, $code = 500){
  http_response_code($code);
  if (ob_get_length()) ob_clean();
  echo json_encode(["ok"=>false, "error"=>$msg], JSON_UNESCAPED_UNICODE);
  exit;
}

/* ===== ตั้งค่าฐานข้อมูล ===== */
$hostname_db = "localhost";
$database_db = "agi";
$username_db = "postgres";
$password_db = "postgres";
$port_db     = "5432";

/* ===== เชื่อมต่อฐานข้อมูล ===== */
$conn_str = "host=$hostname_db port=$port_db dbname=$database_db user=$username_db password=$password_db";
$db = @pg_connect($conn_str);
if (!$db) fail("❌ ไม่สามารถเชื่อมต่อฐานข้อมูลได้");
pg_set_client_encoding($db, "UTF8");

/* ===== รับค่าพารามิเตอร์จากหน้าเว็บ ===== */
$q          = trim($_GET['q'] ?? '');
$facultyRaw = trim($_GET['faculty'] ?? '');
$currRaw    = trim($_GET['curriculum'] ?? '');
$yearRaw    = trim($_GET['years'] ?? '');

/* ===== เลือกตารางตามปีการศึกษา ===== */
$tables = match($yearRaw) {
  '64' => ['dt64_agi'],
  '65' => ['dt65_agi'], 
  '66' => ['dt66_agi'],
  '67' => ['dt67_agi'],
  default => ['dt64_agi','dt65_agi','dt66_agi','dt67_agi']
};

/* ===== ฟังก์ชัน normalize string ===== */
function normalize($s) {
  $s = trim($s ?? '');
  $s = str_replace(["\u{200B}","\u{200C}","\u{FEFF}"], '', $s);
  $s = preg_replace('/\s+/u', ' ', $s);
  return mb_strtolower($s, 'UTF-8');
}

$faculty = normalize($facultyRaw);
$curriculum = normalize($currRaw);

/* ===== เตรียม SQL ===== */
$selects = [];
$params = [];
$idx = 0;

foreach ($tables as $tbl) {
  $sel = "
    SELECT
      s_id::text AS s_id,
      s_name::text AS s_name,
      curriculum::text AS curriculum,
      department::text AS department,
      faculty::text AS faculty,
      graduated_school::text AS graduated_school,
      CASE
        WHEN NULLIF(trim(lat::text),'') ~ '^-?[0-9]+([\\.,][0-9]+)?$'
          THEN REPLACE(trim(lat::text), ',', '.')::double precision
        ELSE NULL
      END AS lat,
      CASE
        WHEN NULLIF(trim(long::text),'') ~ '^-?[0-9]+([\\.,][0-9]+)?$'
          THEN REPLACE(trim(long::text), ',', '.')::double precision
        ELSE NULL
      END AS long,
      subdistrict::text AS subdistrict,
      district::text AS district,
      province::text AS province
    FROM {$tbl}
    WHERE 1=1
  ";

  // ค้นหาตามชื่อหรือลำดับนักศึกษา
  if ($q !== '') {
    $p1 = ++$idx; $p2 = ++$idx;
    $sel .= " AND (s_name ILIKE '%' || $" . $p1 . " || '%' OR s_id ILIKE '%' || $" . $p2 . " || '%') ";
    $params[] = $q;
    $params[] = $q;
  }

  // คณะ
  if ($faculty !== '') {
    $p = ++$idx;
    $sel .= " AND lower(faculty) = $" . $p . " ";
    $params[] = $faculty;
  }

  // หลักสูตร
  if ($curriculum !== '') {
    $p = ++$idx;
    $sel .= " AND lower(curriculum) = $" . $p . " ";
    $params[] = $curriculum;
  }

  $selects[] = $sel;
}

/* รวมข้อมูลจากทุกตาราง */
$sql_union = implode("\nUNION ALL\n", $selects);
$sql = "
  SELECT *
  FROM ({$sql_union}) AS all_rows
  ORDER BY s_name NULLS LAST, s_id
";

$q_res = pg_query_params($db, $sql, $params);
if (!$q_res) fail(pg_last_error($db));

$rows = [];
while ($r = pg_fetch_assoc($q_res)) {
  $r['lat']  = $r['lat']  !== null ? (float)$r['lat']  : null;
  $r['long'] = $r['long'] !== null ? (float)$r['long'] : null;
  $rows[] = $r;
}

/* ===== สรุปข้อมูลสาขาไม่ซ้ำ (แค่ 8 สาขาแรก) ===== */
$curriculums = array_values(array_unique(array_filter(array_column($rows, 'curriculum'))));
$curriculums = array_slice($curriculums, 0, 8);

/* ===== ส่งออก JSON ===== */
if (ob_get_length()) ob_clean();
echo json_encode([
  "ok"          => true,
  "filters"     => [
    "faculty"    => $facultyRaw,
    "curriculum" => $currRaw,
    "q"          => $q,
    "years"      => $yearRaw,
  ],
  "total"       => count($rows),
  "curriculums" => $curriculums,
  "items"       => $rows
], JSON_UNESCAPED_UNICODE);
?>


