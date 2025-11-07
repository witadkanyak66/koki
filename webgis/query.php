<?php
// ตั้งค่าการเชื่อมต่อฐานข้อมูล
$hostname_db = "localhost";
$database_db = "phitsanulok";  // ชื่อฐานข้อมูล
$username_db = "postgres";     // ชื่อผู้ใช้
$password_db = "postgres";     // รหัสผ่าน
$port_db = "5432";             // พอร์ตของ PostgreSQL

// เชื่อมต่อกับฐานข้อมูล PostgreSQL
$db = pg_connect("host=$hostname_db port=$port_db dbname=$database_db user=$username_db password=$password_db");

if (!$db) {
    echo json_encode(["error" => "Unable to connect to the database"]);
    exit;
}

// รับค่าจาก GET request
$lat = isset($_GET['lat']) ? floatval($_GET['lat']) : null;
$lng = isset($_GET['lng']) ? floatval($_GET['lng']) : null;
$distance = isset($_GET['distance']) ? floatval($_GET['distance']) : null;

// ตรวจสอบว่า lat, lng, distance มีค่าหรือไม่
if ($lat === null || $lng === null || $distance === null) {
    echo json_encode(["error" => "Missing lat/lng/distance"]);
    exit;
}

// SQL Query: ดึงหมู่บ้านในระยะที่กำหนด 
$sql = "
SELECT gid,
       vill_code,
       vill_nam_t,
       vill_nam_e,
       tambon_idn,
       amphoe_idn,
       prov_code,
       ST_AsGeoJSON(ST_Transform(geom,4326)) AS geojson
FROM tha_village
WHERE ST_DWithin(
        ST_Transform(ST_SetSRID(ST_MakePoint($lng,$lat),4326),3857),
        ST_Transform(geom,3857),
        $distance
      );
";

// รันคำสั่ง SQL
$query = pg_query($db, $sql);
if (!$query) {
    echo json_encode(["error" => pg_last_error($db)]);
    exit;
}

// สร้าง array สำหรับ GeoJSON
$geojson = [
    "type" => "FeatureCollection",
    "features" => []
];

// วนลูปดึงข้อมูลจากฐานข้อมูล
while ($row = pg_fetch_assoc($query)) {
    $feature = [
        "type" => "Feature",
        "geometry" => json_decode($row["geojson"], true),
        "properties" => [
            "gid" => $row["gid"],
            "vill_code" => $row["vill_code"],
            "vill_nam_t" => $row["vill_nam_t"],
            "vill_nam_e" => $row["vill_nam_e"],
            "tambon_idn" => $row["tambon_idn"],
            "amphoe_idn" => $row["amphoe_idn"],
            "prov_code" => $row["prov_code"]
        ]
    ];
    $geojson["features"][] = $feature;
}

// ส่งผลลัพธ์เป็น GeoJSON
echo json_encode($geojson);
?>
