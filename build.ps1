<#
    Artisan Kode - static site builder

    Wraps each fragment in _src\pages\*.html with _src\shell.html and writes
    plain static HTML to the project root, plus sitemap.xml, robots.txt and
    llms.txt.

        .\build.ps1

    _src is the source of truth. The generated .html files in the root are
    complete, standalone pages with no runtime dependency on this script -
    they can be uploaded to any host as they are. Editing a generated file
    directly works, but the next build overwrites it, so make lasting changes
    in _src\pages\.

    Windows PowerShell 5.1 compatible. No external dependencies.
#>

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$src  = Join-Path $root '_src'

# ---------------------------------------------------------------------------
# Site configuration
# ---------------------------------------------------------------------------

# The address the site is served from. This is the free temporary Hostinger
# address; change this one value and rebuild when the real domain is ready.
$BASE = 'https://curious-blueviolet-kudu-12.hostingersite.com'

$SITE = @{
    Name        = 'Artisan Kode'
    ContactName = 'Keshav Tyagi'
    Street      = 'Sector 54, Golf Course Road'
    City        = 'Gurugram'
    Region      = 'Haryana'
    Postcode    = ''              # fill in once confirmed; left out of the site until then
    Country     = 'IN'

    # PLACEHOLDERS - replace both, set the IsPlaceholder flags to $false,
    # then rebuild. While these are $true the real values are kept out of
    # schema.org output so Google is never fed an invented number.
    Phone              = '+91 00000 00000'
    Email              = 'hello@artisankode.com'
    PhoneIsPlaceholder = $true
    EmailIsPlaceholder = $true
}

# key, label, url - the desktop navigation
$NAV = @(
    @{ Key = 'services'; Label = 'Services'; Url = '/services.html' }
    @{ Key = 'plans';    Label = 'Plans';    Url = '/plans.html'    }
    @{ Key = 'faq';      Label = 'FAQ';      Url = '/faq.html'      }
    @{ Key = 'about';    Label = 'About';    Url = '/about.html'    }
    @{ Key = 'contact';  Label = 'Contact';  Url = '/contact.html'  }
)

# Smaller groups under the main links in the mobile drawer. The free check
# is left out here: the drawer already ends with a button for it.
$DRAWER_GROUPS = @(
    @{ Title = 'Services'; Items = @(
        @{ Key = 'web-dev';        Label = 'Web development';        Url = '/web-development.html'        }
        @{ Key = 'ai-presence';    Label = 'AI presence';            Url = '/ai-presence.html'            }
        @{ Key = 'ai-search';      Label = 'AI search optimisation'; Url = '/ai-search-optimisation.html' }
        @{ Key = 'ai-automations'; Label = 'AI automations';         Url = '/ai-automations.html'         }
    ) }
    @{ Title = 'Where we work'; Items = @(
        @{ Key = 'gurugram'; Label = 'Gurgaon'; Url = '/gurugram.html' }
        @{ Key = 'noida';    Label = 'Noida';   Url = '/noida.html'    }
    ) }
)

# slug = changefreq, priority. Pages absent from this table stay out of the
# sitemap (404, for example).
$SITEMAP = [ordered]@{
    'index'                  = @('weekly',  '1.0')
    'services'               = @('monthly', '0.9')
    'ai-presence'            = @('monthly', '0.9')
    'ai-presence-check'      = @('monthly', '0.9')
    'plans'                  = @('monthly', '0.9')
    'faq'                    = @('monthly', '0.8')
    'web-development'        = @('monthly', '0.8')
    'ai-search-optimisation' = @('monthly', '0.8')
    'ai-automations'         = @('monthly', '0.8')
    'gurugram'               = @('monthly', '0.7')
    'noida'                  = @('monthly', '0.7')
    'contact'                = @('yearly',  '0.7')
    'about'                  = @('yearly',  '0.6')
    'privacy'                = @('yearly',  '0.2')
    'terms'                  = @('yearly',  '0.2')
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

function ConvertTo-HtmlText {
    param([string]$Text)
    if (-not $Text) { return '' }
    return $Text.Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;')
}

function Read-Fragment {
    <# Splits a fragment into its front-matter hashtable and HTML body. #>
    param([string]$Path)

    $raw = [System.IO.File]::ReadAllText($Path)
    $meta = @{}

    if (-not $raw.StartsWith('---')) {
        return @{ Meta = $meta; Body = $raw.Trim() }
    }

    $parts = $raw.Substring(3) -split '(?m)^---\s*$', 2
    if ($parts.Count -lt 2) {
        return @{ Meta = $meta; Body = $raw.Trim() }
    }

    $lastKey = $null
    foreach ($line in ($parts[0] -split "`r?`n")) {
        if (-not $line.Trim()) { continue }

        # An indented line continues the previous key's value.
        if ($line -match '^\s+' -and $lastKey) {
            $meta[$lastKey] = ($meta[$lastKey] + ' ' + $line.Trim())
            continue
        }

        $idx = $line.IndexOf(':')
        if ($idx -lt 1) { continue }

        $lastKey = $line.Substring(0, $idx).Trim()
        $meta[$lastKey] = $line.Substring($idx + 1).Trim()
    }

    return @{ Meta = $meta; Body = $parts[1].Trim() }
}

function Get-NavHtml {
    param([string]$Active)
    $rows = foreach ($item in $NAV) {
        $cur = ''
        if ($item.Key -eq $Active) { $cur = ' aria-current="page"' }
        '<li><a class="nav__link" href="{0}"{1}>{2}</a></li>' -f $item.Url, $cur, $item.Label
    }
    return ($rows -join "`n          ")
}

function Get-DrawerHtml {
    param([string]$Active)
    $rows = foreach ($item in $NAV) {
        $cur = ''
        if ($item.Key -eq $Active) { $cur = ' aria-current="page"' }
        '<li><a href="{0}"{1}>{2}</a></li>' -f $item.Url, $cur, $item.Label
    }
    return ($rows -join "`n            ")
}

function Get-DrawerGroupsHtml {
    param([string]$Active)
    $n = 0
    $groups = foreach ($group in $DRAWER_GROUPS) {
        $n++
        $links = foreach ($item in $group.Items) {
            $cur = ''
            if ($item.Key -eq $Active) { $cur = ' aria-current="page"' }
            '<li><a href="{0}"{1}>{2}</a></li>' -f $item.Url, $cur, $item.Label
        }
        ('<div class="drawer__group"><p class="drawer__title" id="drawer-g{0}">{1}</p><ul aria-labelledby="drawer-g{0}">{2}</ul></div>' -f $n, $group.Title, ($links -join ''))
    }
    return ($groups -join "`n      ")
}

function Get-Crumbs {
    <# Builds the breadcrumb trail for a page from its front matter. #>
    param([hashtable]$Meta, [string]$Slug)

    if ($Slug -eq 'index') { return @() }

    $trail = [System.Collections.ArrayList]@()
    [void]$trail.Add(@{ Name = 'Home'; Url = '/' })

    if ($Meta.ContainsKey('crumbs') -and $Meta['crumbs']) {
        foreach ($part in ($Meta['crumbs'] -split '\|')) {
            $bits = $part -split '>', 2
            [void]$trail.Add(@{
                Name = $bits[0].Trim()
                Url  = if ($bits.Count -gt 1) { $bits[1].Trim() } else { '' }
            })
        }
    }

    $leaf = $Slug
    foreach ($k in @('crumb', 'h1', 'title')) {
        if ($Meta.ContainsKey($k) -and $Meta[$k]) { $leaf = $Meta[$k]; break }
    }
    [void]$trail.Add(@{ Name = $leaf; Url = '' })

    return $trail
}

function Get-CrumbsHtml {
    param($Trail)
    if (-not $Trail -or $Trail.Count -lt 2) { return '' }

    $items = ''
    for ($i = 0; $i -lt $Trail.Count - 1; $i++) {
        $items += '<li><a href="{0}">{1}</a></li>' -f $Trail[$i].Url, (ConvertTo-HtmlText $Trail[$i].Name)
    }
    $items += '<li aria-current="page">{0}</li>' -f (ConvertTo-HtmlText $Trail[-1].Name)

    return "<nav aria-label=`"Breadcrumb`" class=`"shell`">`n      <ol class=`"crumbs`">$items</ol>`n    </nav>"
}

# ---------------------------------------------------------------------------
# Structured data
# ---------------------------------------------------------------------------

function Get-SchemaJson {
    param([hashtable]$Meta, [string]$Slug, $Trail)

    $pageUrl = if ($Slug -eq 'index') { "$BASE/" } else { "$BASE/$Slug.html" }

    $org = [ordered]@{
        '@type'       = 'ProfessionalService'
        '@id'         = "$BASE/#organisation"
        'name'        = $SITE.Name
        'description' = 'Artisan Kode is a web development and AI presence studio in Gurugram. We build fast websites and get local businesses found on Google and described accurately in AI assistant answers.'
        'url'         = "$BASE/"
        'founder'     = [ordered]@{ '@type' = 'Person'; 'name' = $SITE.ContactName }
        'address'     = [ordered]@{
            '@type'           = 'PostalAddress'
            'streetAddress'   = $SITE.Street
            'addressLocality' = $SITE.City
            'addressRegion'   = $SITE.Region
            'addressCountry'  = $SITE.Country
        }
        'areaServed'  = @(
            [ordered]@{ '@type' = 'City'; 'name' = 'Gurugram' }
            [ordered]@{ '@type' = 'City'; 'name' = 'Noida' }
            [ordered]@{ '@type' = 'City'; 'name' = 'Delhi' }
            [ordered]@{ '@type' = 'AdministrativeArea'; 'name' = 'Delhi NCR' }
        )
        'knowsAbout'  = @(
            'Web development'
            'Search engine optimisation'
            'Generative engine optimisation'
            'Google Business Profile optimisation'
            'AI search visibility'
            'Business process automation'
        )
        'priceRange'        = 'INR 4,999 - 24,999'
        'currenciesAccepted'= 'INR'
        'paymentAccepted'   = 'Bank transfer, UPI'
    }

    if ($SITE.Postcode) { $org['address']['postalCode'] = $SITE.Postcode }

    # Contact details are published only once they are real.
    if (-not $SITE.EmailIsPlaceholder) { $org['email']     = $SITE.Email }
    if (-not $SITE.PhoneIsPlaceholder) { $org['telephone'] = $SITE.Phone }

    $graph = [System.Collections.ArrayList]@()
    [void]$graph.Add($org)

    [void]$graph.Add([ordered]@{
        '@type'      = 'WebSite'
        '@id'        = "$BASE/#website"
        'name'       = $SITE.Name
        'url'        = "$BASE/"
        'publisher'  = [ordered]@{ '@id' = "$BASE/#organisation" }
        'inLanguage' = 'en-IN'
    })

    $desc = ''
    if ($Meta.ContainsKey('description')) { $desc = $Meta['description'] }
    $name = $SITE.Name
    if ($Meta.ContainsKey('title')) { $name = $Meta['title'] }

    [void]$graph.Add([ordered]@{
        '@type'       = 'WebPage'
        '@id'         = "$pageUrl#page"
        'url'         = $pageUrl
        'name'        = $name
        'description' = $desc
        'isPartOf'    = [ordered]@{ '@id' = "$BASE/#website" }
        'about'       = [ordered]@{ '@id' = "$BASE/#organisation" }
        'inLanguage'  = 'en-IN'
    })

    if ($Trail -and $Trail.Count -gt 1) {
        $elements = [System.Collections.ArrayList]@()
        for ($i = 0; $i -lt $Trail.Count; $i++) {
            $node = [ordered]@{
                '@type'    = 'ListItem'
                'position' = $i + 1
                'name'     = $Trail[$i].Name
            }
            if ($Trail[$i].Url) { $node['item'] = "$BASE$($Trail[$i].Url)" }
            [void]$elements.Add($node)
        }
        [void]$graph.Add([ordered]@{
            '@type'           = 'BreadcrumbList'
            'itemListElement' = $elements
        })
    }

    $json = [ordered]@{
        '@context' = 'https://schema.org'
        '@graph'   = $graph
    } | ConvertTo-Json -Depth 20

    # Page-specific nodes live in _src\schema\<slug>.json and are spliced into
    # the graph as raw JSON, which keeps those files readable and hand-editable.
    $extraPath = Join-Path $src "schema/$Slug.json"
    if (Test-Path $extraPath) {
        $extraRaw = ([System.IO.File]::ReadAllText($extraPath)).Replace('{{base}}', $BASE).Trim()
        if ($extraRaw.StartsWith('[')) {
            $extraRaw = $extraRaw.Substring(1, $extraRaw.Length - 2).Trim()
        }
        # Append before the closing bracket of "@graph".
        $close = $json.LastIndexOf(']')
        if ($close -gt 0) {
            $json = $json.Substring(0, $close).TrimEnd() + ",`n" + $extraRaw + "`n  " + $json.Substring($close)
        }
    }

    # ConvertTo-Json escapes forward slashes and non-ASCII; undo both so the
    # output stays legible to a human reading View Source.
    $json = $json.Replace('\/', '/')
    $json = [System.Text.RegularExpressions.Regex]::Replace(
        $json, '\\u([0-9a-fA-F]{4})',
        { param($m) [char][int]('0x' + $m.Groups[1].Value) }
    )

    return $json
}

# ---------------------------------------------------------------------------
# Page rendering
# ---------------------------------------------------------------------------

function Build-Page {
    param([string]$Path, [string]$Shell)

    $slug = [System.IO.Path]::GetFileNameWithoutExtension($Path)
    $frag = Read-Fragment -Path $Path
    $meta = $frag.Meta

    $trail     = Get-Crumbs -Meta $meta -Slug $slug
    $canonical = if ($slug -eq 'index') { "$BASE/" } else { "$BASE/$slug.html" }

    $title = $SITE.Name
    if ($meta.ContainsKey('title')) { $title = $meta['title'] }

    $fullTitle = if ($slug -eq 'index') { $title } else { "$title" + ' | ' + $SITE.Name }

    $ogTitle = $title
    if ($meta.ContainsKey('og_title')) { $ogTitle = $meta['og_title'] }

    $ogType = if ($slug -eq 'index') { 'website' } else { 'article' }

    $bodyClass = "page-$slug"
    if ($meta.ContainsKey('body_class')) { $bodyClass = $meta['body_class'] }

    $navKey = ''
    if ($meta.ContainsKey('nav')) { $navKey = $meta['nav'] }

    $desc = ''
    if ($meta.ContainsKey('description')) { $desc = $meta['description'] }

    $noindex = $meta.ContainsKey('noindex') -and $meta['noindex'] -eq 'true'
    $robots  = if ($noindex) { 'noindex, follow' }
               else { 'index, follow, max-image-preview:large, max-snippet:-1' }

    $out = $Shell.Replace('{{content}}', $frag.Body)

    # Shared blocks: {{> name}} in a page is replaced by _src\partials\name.html,
    # so a piece used on several pages (the sample report) is written once.
    $out = [System.Text.RegularExpressions.Regex]::Replace($out, '\{\{>\s*([\w-]+)\s*\}\}',
        [System.Text.RegularExpressions.MatchEvaluator] {
            param($m)
            $partial = Join-Path (Join-Path $src 'partials') ($m.Groups[1].Value + '.html')
            if (-not (Test-Path $partial)) { throw "Missing partial: $partial" }
            return ([System.IO.File]::ReadAllText($partial)).Trim()
        })

    $swaps = [ordered]@{
        '{{lang}}'         = 'en-IN'
        '{{title}}'        = (ConvertTo-HtmlText $fullTitle)
        '{{description}}'  = (ConvertTo-HtmlText $desc)
        '{{canonical}}'    = $canonical
        '{{robots}}'       = $robots
        '{{og_title}}'     = (ConvertTo-HtmlText $ogTitle)
        '{{og_type}}'      = $ogType
        '{{base}}'         = $BASE
        '{{body_class}}'   = $bodyClass
        '{{nav}}'          = (Get-NavHtml   -Active $navKey)
        '{{drawer}}'       = (Get-DrawerHtml -Active $navKey)
        '{{drawer_groups}}' = (Get-DrawerGroupsHtml -Active $navKey)
        '{{crumbs}}'       = (Get-CrumbsHtml -Trail $trail)
        '{{schema}}'       = (Get-SchemaJson -Meta $meta -Slug $slug -Trail $trail)
        '{{year}}'         = (Get-Date).Year.ToString()
        '{{phone}}'        = $SITE.Phone
        '{{email}}'        = $SITE.Email
        '{{contact_name}}' = $SITE.ContactName
        '{{street}}'       = $SITE.Street
        '{{city}}'         = $SITE.City
        '{{region}}'       = $SITE.Region
        '{{postcode}}'     = $SITE.Postcode
    }

    # Literal .Replace, not -replace: the braces in {{token}} are regex
    # quantifier syntax and would need escaping otherwise.
    if (-not $SITE.Postcode) { $out = $out.Replace(' {{postcode}}', '') }
    foreach ($key in $swaps.Keys) {
        $out = $out.Replace($key, [string]$swaps[$key])
    }

    return $out
}

# ---------------------------------------------------------------------------
# sitemap.xml / robots.txt / llms.txt
# ---------------------------------------------------------------------------

function Write-Sitemap {
    param([string[]]$Slugs)

    $today = (Get-Date).ToString('yyyy-MM-dd')
    $rows = foreach ($slug in $Slugs) {
        if (-not $SITEMAP.Contains($slug)) { continue }
        $freq = $SITEMAP[$slug][0]
        $prio = $SITEMAP[$slug][1]
        $loc  = if ($slug -eq 'index') { "$BASE/" } else { "$BASE/$slug.html" }
        "  <url>`n    <loc>$loc</loc>`n    <lastmod>$today</lastmod>`n    <changefreq>$freq</changefreq>`n    <priority>$prio</priority>`n  </url>"
    }

    $xml = @"
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
$($rows -join "`n")
</urlset>
"@

    [System.IO.File]::WriteAllText((Join-Path $root 'sitemap.xml'), $xml, (New-Object System.Text.UTF8Encoding $false))
}

function Write-Robots {
    $txt = @"
# Artisan Kode
# Search crawlers and AI assistants are both welcome here.

User-agent: *
Allow: /

# Named AI crawlers, allowed explicitly so there is no ambiguity.
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: CCBot
Allow: /

User-agent: Bytespider
Allow: /

Sitemap: $BASE/sitemap.xml
"@
    [System.IO.File]::WriteAllText((Join-Path $root 'robots.txt'), $txt, (New-Object System.Text.UTF8Encoding $false))
}

function Write-Llms {
    $srcFile = Join-Path $src 'llms.txt'
    if (-not (Test-Path $srcFile)) { return }
    $txt = ([System.IO.File]::ReadAllText($srcFile)).Replace('{{base}}', $BASE)
    [System.IO.File]::WriteAllText((Join-Path $root 'llms.txt'), $txt, (New-Object System.Text.UTF8Encoding $false))
}

# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------

$shellPath = Join-Path $src 'shell.html'
if (-not (Test-Path $shellPath)) { throw "Missing $shellPath" }
$shell = [System.IO.File]::ReadAllText($shellPath)

$fragments = Get-ChildItem -Path (Join-Path $src 'pages') -Filter '*.html' | Sort-Object Name
if (-not $fragments) { throw 'No page fragments found in _src\pages\' }

$utf8 = New-Object System.Text.UTF8Encoding $false
$built = [System.Collections.ArrayList]@()

Write-Host ''
foreach ($f in $fragments) {
    $slug = [System.IO.Path]::GetFileNameWithoutExtension($f.Name)
    $html = Build-Page -Path $f.FullName -Shell $shell
    [System.IO.File]::WriteAllText((Join-Path $root "$slug.html"), $html, $utf8)
    [void]$built.Add($slug)
    Write-Host ("  built  {0,-26} {1,7:n0} bytes" -f "$slug.html", $html.Length)
}

Write-Sitemap -Slugs $built
Write-Robots
Write-Llms

Write-Host ''
Write-Host ("  {0} pages, sitemap.xml, robots.txt, llms.txt" -f $built.Count)
Write-Host ("  Canonical base: {0}" -f $BASE)

if ($SITE.PhoneIsPlaceholder -or $SITE.EmailIsPlaceholder) {
    Write-Host ''
    Write-Host '  Note: phone and email are still placeholders. Set them in the' -ForegroundColor Yellow
    Write-Host '        $SITE block at the top of build.ps1, flip the two' -ForegroundColor Yellow
    Write-Host '        IsPlaceholder flags to $false, then rebuild.' -ForegroundColor Yellow
}
Write-Host ''
