<?php

namespace App\Support;

use App\Exceptions\BusinessRuleException;
use ZipArchive;

/**
 * Lecture et écriture minimales de classeurs Excel (.xlsx), sans bibliothèque externe.
 * Seule la première feuille est lue ; les valeurs sont renvoyées telles quelles (texte ou nombre).
 */
final class Xlsx
{
    private const MAX_ENTRY_BYTES = 20_000_000;

    private const MAX_ROWS = 5000;

    /** @return list<list<string|float|null>> */
    public static function read(string $path): array
    {
        if (! class_exists(ZipArchive::class)) {
            throw new BusinessRuleException("L'extension PHP « zip » est nécessaire pour lire un fichier Excel. Activez-la dans php.ini ou importez un fichier CSV.", 'zip_missing');
        }

        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            throw new BusinessRuleException("Ce fichier n'est pas un classeur Excel (.xlsx) valide.", 'invalid_xlsx');
        }

        try {
            $sheetPath = self::firstSheetPath($zip);
            $sheetXml = self::entry($zip, $sheetPath);
            if ($sheetXml === null) {
                throw new BusinessRuleException('Le classeur Excel ne contient aucune feuille lisible.', 'invalid_xlsx');
            }
            $shared = self::sharedStrings($zip);
        } finally {
            $zip->close();
        }

        $sheet = @simplexml_load_string($sheetXml, 'SimpleXMLElement', LIBXML_NONET | LIBXML_COMPACT);
        if ($sheet === false) {
            throw new BusinessRuleException('La feuille Excel est illisible.', 'invalid_xlsx');
        }

        $rows = [];
        $sheetData = $sheet->sheetData ?? null;
        if ($sheetData === null) {
            return [];
        }

        foreach ($sheetData->row as $row) {
            $line = [];
            $max = -1;
            $position = 0;
            foreach ($row->c as $cell) {
                $ref = (string) $cell['r'];
                $col = $ref !== '' ? self::columnIndex($ref) : $position;
                $position = $col + 1;
                $line[$col] = self::cellValue($cell, $shared);
                $max = max($max, $col);
            }
            $out = [];
            for ($i = 0; $i <= $max; $i++) {
                $out[] = $line[$i] ?? null;
            }
            $index = (int) $row['r'] > 0 ? (int) $row['r'] - 1 : count($rows);
            while (count($rows) < $index) {
                $rows[] = [];
            }
            $rows[] = $out;
            if (count($rows) > self::MAX_ROWS + 1) {
                throw new BusinessRuleException('Le fichier contient trop de lignes (maximum '.self::MAX_ROWS.').', 'too_many_rows');
            }
        }

        return $rows;
    }

    /**
     * Écrit un classeur d'une feuille ; la première ligne est mise en gras. Retourne le chemin d'un fichier temporaire.
     *
     * @param  list<list<string|int|float|null>>  $rows
     * @param  list<int>  $widths  largeur des colonnes, en caractères
     */
    public static function write(array $rows, string $sheetName = 'Feuille1', array $widths = []): string
    {
        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        $zip = new ZipArchive;
        if ($zip->open($path, ZipArchive::OVERWRITE | ZipArchive::CREATE) !== true) {
            throw new BusinessRuleException("Impossible de créer le fichier Excel.", 'xlsx_write_failed');
        }

        $name = htmlspecialchars(mb_substr(preg_replace('/[\\\\\/?*\[\]:]/', ' ', $sheetName), 0, 31), ENT_XML1);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            .'</Types>');
        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>');
        $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<sheets><sheet name="'.$name.'" sheetId="1" r:id="rId1"/></sheets></workbook>');
        $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            .'</Relationships>');
        $zip->addFromString('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
            .'<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
            .'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
            .'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            .'<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            .'<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
            .'<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
            .'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
            .'</styleSheet>');

        $xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
        if ($widths !== []) {
            $xml .= '<cols>';
            foreach ($widths as $i => $w) {
                $n = $i + 1;
                $xml .= '<col min="'.$n.'" max="'.$n.'" width="'.$w.'" customWidth="1"/>';
            }
            $xml .= '</cols>';
        }
        $xml .= '<sheetData>';
        foreach ($rows as $r => $row) {
            $xml .= '<row r="'.($r + 1).'">';
            foreach (array_values($row) as $c => $value) {
                if ($value === null || $value === '') {
                    continue;
                }
                $ref = self::columnName($c).($r + 1);
                // Les valeurs sont écrites comme du texte (style 2 hors en-tête) : un code « 0411 » reste intact.
                $style = $r === 0 ? 1 : 2;
                $xml .= '<c r="'.$ref.'" s="'.$style.'" t="inlineStr"><is><t xml:space="preserve">'
                    .htmlspecialchars((string) $value, ENT_XML1 | ENT_SUBSTITUTE).'</t></is></c>';
            }
            $xml .= '</row>';
        }
        $xml .= '</sheetData></worksheet>';
        $zip->addFromString('xl/worksheets/sheet1.xml', $xml);
        $zip->close();

        return $path;
    }

    private static function entry(ZipArchive $zip, string $name): ?string
    {
        $stat = $zip->statName($name);
        if ($stat === false) {
            return null;
        }
        if ($stat['size'] > self::MAX_ENTRY_BYTES) {
            throw new BusinessRuleException('Le fichier Excel est trop volumineux.', 'xlsx_too_large');
        }
        $data = $zip->getFromName($name);

        return $data === false ? null : $data;
    }

    private static function firstSheetPath(ZipArchive $zip): string
    {
        $workbook = self::entry($zip, 'xl/workbook.xml');
        $rels = self::entry($zip, 'xl/_rels/workbook.xml.rels');
        if ($workbook !== null && $rels !== null) {
            $wb = @simplexml_load_string($workbook, 'SimpleXMLElement', LIBXML_NONET);
            $rl = @simplexml_load_string($rels, 'SimpleXMLElement', LIBXML_NONET);
            if ($wb !== false && $rl !== false) {
                $wb->registerXPathNamespace('m', 'http://schemas.openxmlformats.org/spreadsheetml/2006/main');
                $sheet = $wb->xpath('//m:sheets/m:sheet')[0] ?? null;
                if ($sheet !== null) {
                    $rid = (string) $sheet->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships')['id'];
                    foreach ($rl->Relationship as $rel) {
                        if ((string) $rel['Id'] === $rid) {
                            $target = ltrim((string) $rel['Target'], '/');

                            return str_starts_with($target, 'xl/') ? $target : 'xl/'.$target;
                        }
                    }
                }
            }
        }

        return 'xl/worksheets/sheet1.xml';
    }

    /** @return list<string> */
    private static function sharedStrings(ZipArchive $zip): array
    {
        $xml = self::entry($zip, 'xl/sharedStrings.xml');
        if ($xml === null) {
            return [];
        }
        $doc = @simplexml_load_string($xml, 'SimpleXMLElement', LIBXML_NONET | LIBXML_COMPACT);
        if ($doc === false) {
            return [];
        }
        $out = [];
        foreach ($doc->si as $si) {
            $text = '';
            if (isset($si->t)) {
                $text = (string) $si->t;
            } else {
                foreach ($si->r as $run) {
                    $text .= (string) $run->t;
                }
            }
            $out[] = $text;
        }

        return $out;
    }

    /** @param  list<string>  $shared */
    private static function cellValue(\SimpleXMLElement $cell, array $shared): string|float|null
    {
        $type = (string) $cell['t'];
        if ($type === 'inlineStr') {
            $text = '';
            if (isset($cell->is->t)) {
                $text = (string) $cell->is->t;
            } else {
                foreach ($cell->is->r ?? [] as $run) {
                    $text .= (string) $run->t;
                }
            }

            return $text;
        }
        if (! isset($cell->v)) {
            return null;
        }
        $raw = (string) $cell->v;
        if ($type === 's') {
            return $shared[(int) $raw] ?? null;
        }
        if ($type === 'str' || $type === 'e') {
            return $raw;
        }
        if ($type === 'b') {
            return $raw === '1' ? 'oui' : 'non';
        }

        return is_numeric($raw) ? (float) $raw : $raw;
    }

    private static function columnIndex(string $ref): int
    {
        $letters = preg_replace('/[^A-Za-z]/', '', $ref);
        $n = 0;
        foreach (str_split(strtoupper($letters)) as $ch) {
            $n = $n * 26 + (ord($ch) - 64);
        }

        return max($n - 1, 0);
    }

    private static function columnName(int $index): string
    {
        $name = '';
        for ($n = $index + 1; $n > 0; $n = intdiv($n - 1, 26)) {
            $name = chr(65 + ($n - 1) % 26).$name;
        }

        return $name;
    }
}
