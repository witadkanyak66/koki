<?php 
$hostname_db = "localhost"; 
$database_db = "phitsanulok";   // ชื่อ database ต้องมีจริง
$username_db = "postgres"; 
$password_db = "postgres"; 
$port_db     = "5432"; 

// connect database
$db = pg_connect("host=$hostname_db port=$port_db dbname=$database_db user=$username_db password=$password_db");

if (!$db) {
    die("Database connection failed.");
}

// รับค่าจาก JS
$lat  = $_GET['lat'] ?? null; 
$lng  = $_GET['lng'] ?? null; 
$name = $_GET['name'] ?? null; 

if ($lat && $lng && $name) {

    // insert ข้อมูล
    $sql_insert = "INSERT INTO points(geom, name) 
                   VALUES (ST_SetSRID(ST_Point($lng, $lat),4326), $1)";
    pg_query_params($db, $sql_insert, array($name));
}

// query กลับมาเป็น geojson
$sql_select = "SELECT gid, name, ST_AsGeoJSON(geom,5) AS geojson FROM points;";
$query = pg_query($db, $sql_select);

$geojson = array(
    'type' => 'FeatureCollection', 
    'features' => array()
);

while ($edge = pg_fetch_assoc($query)) { 
    $feature = array( 
        'type' => 'Feature', 
        'geometry' => json_decode($edge['geojson'], true), 
        'properties' => array( 
            'gid'  => $edge['gid'], 
            'name' => $edge['name'] 
        ) 
    ); 
    array_push($geojson['features'], $feature); 
} 

echo json_encode($geojson); 
?>




