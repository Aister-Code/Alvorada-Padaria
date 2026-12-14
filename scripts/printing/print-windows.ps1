param([ValidateSet('check','print','secret')][string]$Mode = 'check')
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$started = $false
try {
    $text = [Console]::In.ReadToEnd()
    if ($text.Length -gt 1048576) { throw 'invalid_payload' }
    $payload = $text | ConvertFrom-Json
    if ($Mode -eq 'secret') {
        Add-Type -AssemblyName System.Security
        $bytes = [Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($payload.protectedSecret), $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
        $secret = [Text.Encoding]::UTF8.GetString($bytes)
        if ($secret -notmatch '^[a-f0-9]{64}$') { throw 'invalid_secret' }
        @{ ok = $true; secret = $secret } | ConvertTo-Json -Compress
        [Array]::Clear($bytes, 0, $bytes.Length)
        exit 0
    }
    Add-Type -AssemblyName System.Drawing
    $name = [string]$payload.printerName
    if ([string]::IsNullOrWhiteSpace($name) -or $name.Length -gt 160 -or $name -match '[\r\n\x00]') { throw 'printer_unavailable' }
    $settings = [Drawing.Printing.PrinterSettings]::new()
    $settings.PrinterName = $name
    $ready = $settings.IsValid
    if ($ready) {
        $status = Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -ceq $name } | Select-Object -First 1
        if ($status -and ($status.WorkOffline -or $status.PrinterStatus -eq 7)) { $ready = $false }
    }
    if ($Mode -eq 'check') {
        @{ ok = $true; ready = [bool]$ready } | ConvertTo-Json -Compress
        exit 0
    }
    if (-not $ready) { throw 'printer_unavailable' }
    if ($payload.layout.paperWidthMm -ne 80 -or $payload.layout.printableWidthMm -ne 72 -or $payload.layout.lines.Count -gt 2000 -or $payload.copies -notin @(1,2,3)) { throw 'invalid_payload' }
    Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Printing;
using System.Collections.Generic;
public sealed class AlvoradaPrintLine {
    public string Text;
    public string Align;
    public bool Bold;
    public int Size;
}
public static class AlvoradaDriverPrint {
    private static StringFormat Format(AlvoradaPrintLine line) {
        var result = new StringFormat();
        result.Alignment = line.Align == "center" ? StringAlignment.Center : line.Align == "right" ? StringAlignment.Far : StringAlignment.Near;
        result.Trimming = StringTrimming.None;
        return result;
    }
    private static Font FontFor(AlvoradaPrintLine line) {
        return new Font("Courier New", line.Size, line.Bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Point);
    }
    private static float Height(Graphics graphics, AlvoradaPrintLine line, float width) {
        using (Font font = FontFor(line)) using (StringFormat format = Format(line)) {
            return Math.Max(line.Size * 25.4f / 72f * 1.25f, graphics.MeasureString(line.Text, font, new SizeF(width, 1000), format).Height + 0.3f);
        }
    }
    public static void Print(string printer, string name, short copies, AlvoradaPrintLine[] lines) {
        using (var document = new PrintDocument()) {
            document.PrinterSettings.PrinterName = printer;
            document.PrinterSettings.Copies = copies;
            document.PrinterSettings.Collate = true;
            document.DocumentName = name;
            document.PrintController = new StandardPrintController();
            document.DefaultPageSettings.Margins = new Margins(0,0,0,0);
            document.DefaultPageSettings.PaperSize = new PaperSize("Alvorada 80 mm", 315, 11000);
            float desiredHeight = 10;
            using (Graphics measurement = document.PrinterSettings.CreateMeasurementGraphics()) {
                measurement.PageUnit = GraphicsUnit.Millimeter;
                foreach (var line in lines) desiredHeight += Height(measurement, line, 72);
            }
            int paperHeight = (int)Math.Ceiling(Math.Max(40, desiredHeight) * 100 / 25.4);
            document.DefaultPageSettings.PaperSize = new PaperSize("Alvorada 80 mm", 315, Math.Min(paperHeight,11000));
            int index = 0;
            document.PrintPage += delegate(object sender, PrintPageEventArgs page) {
                page.Graphics.PageUnit = GraphicsUnit.Millimeter;
                float left = Math.Max(0, 4 - page.PageSettings.HardMarginX * 0.254f);
                float top = Math.Max(0, 3 - page.PageSettings.HardMarginY * 0.254f);
                float width = Math.Min(72, page.PageSettings.PrintableArea.Width * 0.254f - left);
                float bottom = page.PageBounds.Height * 0.254f - 4 - page.PageSettings.HardMarginY * 0.254f;
                if (width < 60 || bottom <= top) throw new InvalidOperationException("paper_configuration_required");
                float y = top;
                int first = index;
                while (index < lines.Length) {
                    var line = lines[index];
                    float height = Height(page.Graphics, line, width);
                    if (y + height > bottom && index > first) break;
                    using (Font font = FontFor(line)) using (StringFormat format = Format(line)) {
                        page.Graphics.DrawString(line.Text, font, Brushes.Black, new RectangleF(left,y,width,height), format);
                    }
                    y += height;
                    index++;
                }
                page.HasMorePages = index < lines.Length;
            };
            document.Print();
        }
    }
}
'@
    $lines = [Collections.Generic.List[AlvoradaPrintLine]]::new()
    foreach ($line in $payload.layout.lines) {
        if ($line.size -notin @(9,11,13,14,16,18) -or $line.align -notin @('left','center','right') -or ([string]$line.text).Length -gt 160 -or ([string]$line.text) -match '[\x00-\x1f\x7f]') { throw 'invalid_payload' }
        $record = [AlvoradaPrintLine]::new()
        $record.Text = [string]$line.text
        $record.Size = [int]$line.size
        $record.Bold = [bool]$line.bold
        $record.Align = [string]$line.align
        $lines.Add($record)
    }
    $started = $true
    [AlvoradaDriverPrint]::Print($name, [string]$payload.jobName, [short]$payload.copies, $lines.ToArray())
    @{ ok = $true; state = 'sent' } | ConvertTo-Json -Compress
} catch {
    $code = if ($_.Exception.Message -eq 'printer_unavailable') { 'printer_unavailable' } else { 'print_failed' }
    @{ ok = $false; code = $code; beforePrint = (-not $started) } | ConvertTo-Json -Compress
    exit 1
}
