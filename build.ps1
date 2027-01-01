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

# The address the site is served from. Change this one value and
# rebuild to move the site to another address.
$BASE = 'https://artisankode.com'

# Snow and a snowman in the footer: the last day they show, in the visitor's own
# time (year-month-day). To bring them back next winter, set a new date and
# rebuild. Empty: no snow.
$SnowUntil = '2027-01-04'

$SITE = @{
    Name        = 'Artisan Kode'
    ContactName = 'Keshav Tyagi'
    ContactRole = 'Founder'
    FounderPhoto = '/assets/img/keshav-tyagi-founder.webp'   # with a 640 px wide copy named -m.webp. Empty: no photo, no frame
    FounderPhotoSize = @(1200, 1200)   # its width and height
    Street      = 'Sector 54'
    City        = 'Gurugram'
    Region      = 'Haryana'
    Postcode    = ''              # fill in once confirmed; left out of the site until then
    Country     = 'IN'

    # While EmailIsPlaceholder is $true the address appears nowhere. The two
    # forms save to our own database (enquiry.php); $false takes them off the
    # site and puts the phone number in their place.
    Phone              = '+91 99589 83325'
    Email              = 'hello@artisankode.com'
    PhoneIsPlaceholder = $false
    EmailIsPlaceholder = $false
    FormsOn            = $true
}

# Our own pages elsewhere. One line each: a name and the full address. They
# appear in the structured data (sameAs), the footer, the contact page, llms.txt
# and agents/facts.json. Only add a page that really is ours.
$PROFILES = [ordered]@{
    'Instagram' = 'https://www.instagram.com/artisankode/'
    'LinkedIn'  = 'https://www.linkedin.com/company/artisankode'
    'Crunchbase' = 'https://www.crunchbase.com/organization/artisan-kode'
    'Clutch' = 'https://clutch.co/profile/artisan-kode'
    'The Manifest' = 'https://themanifest.com/company/artisan-kode'
}
# These stay out of the footer's Follow list: only machines read them.
$UNLISTED = @('The Manifest')

# ---------------------------------------------------------------------------
# Plans and prices - the ONE place to change a name or a price
#
# Pages, structured data, llms.txt and the contact form all read these through
# tokens, so a change here reaches every page on the next build:
#
#   {{line:consult}}       the name of a part             Lens
#   {{name:lens-audit}}    a plan's name                  Lens Audit
#   {{price:lens-audit}}   its price for people           ₹9,999 in India, $499 elsewhere
#                          (Free when 0)
#   {{amount:lens-audit}}  its rupee price for machines   9999
#   {{usd:lens-audit}}     its dollar price for machines  499
#   {{per:orbit-watch}}    "a month" for monthly plans, empty otherwise
#
# Amount is whole rupees, for businesses in India. Usd is whole US dollars, for
# everyone else. Both are before tax. The two are set separately, and the
# dollar prices are higher on purpose; they are not a conversion.
# ---------------------------------------------------------------------------

# The three parts of the work. Menu labels stay Consulting, Build and Platform;
# these are the names the plans carry.
$LINES = [ordered]@{
    consult  = 'Lens'
    build    = 'Launch'
    platform = 'Orbit'
}

$PLANS = [ordered]@{
    'snapshot'      = @{ Name = 'Lens Snapshot';  Amount = 0;     Usd = 0;    Monthly = $false }
    'lens-audit'    = @{ Name = 'Lens Audit';     Amount = 14999; Usd = 499;  Monthly = $false }
    'launch-basics' = @{ Name = 'Launch Basics';  Amount = 11999; Usd = 349;  Monthly = $false }
    'launch-setup'  = @{ Name = 'Launch Setup';   Amount = 24999; Usd = 899;  Monthly = $false }
    'launch-plus'   = @{ Name = 'Launch Plus';    Amount = 44999; Usd = 1799; Monthly = $false }
    'orbit-watch'   = @{ Name = 'Orbit Watch';    Amount = 2499;  Usd = 99;   Monthly = $true  }
    'orbit-partner' = @{ Name = 'Orbit Partner';  Amount = 7999;  Usd = 349;  Monthly = $true  }
    'orbit-growth'  = @{ Name = 'Orbit Growth';   Amount = 17999; Usd = 699;  Monthly = $true  }
    # No published price (Keshav, 1 January 2027): we talk first, then quote.
    'custom'        = @{ Name = 'Custom work';    Amount = $null; Usd = $null; Monthly = $false; Quote = $true }
}

# How long the audit fee stays creditable against Launch Setup or Launch Plus, in
# days. It never applies to Launch Basics, which costs less than the audit.
$CREDIT_DAYS = 30

# How much of the audit fee comes off, as {{credit}}. In dollars it is the whole fee.
$CREDIT = @{ Amount = 7500; Usd = 499 }

# key, label, url - the desktop navigation
$NAV = @(
    @{ Key = 'consulting';   Label = 'Consulting';   Url = '/consulting.html'   }
    @{ Key = 'build';        Label = 'What we build'; Url = '/build.html'        }
    @{ Key = 'platform';     Label = 'Platform';     Url = '/platform.html'     }
    @{ Key = 'how-it-works'; Label = 'How it works'; Url = '/how-it-works.html' }
    @{ Key = 'pricing';      Label = 'Pricing';      Url = '/pricing.html'      }
    @{ Key = 'about';        Label = 'About';        Url = '/about.html'        }
    @{ Key = 'faq';          Label = 'FAQ';          Url = '/faq.html'          }
    @{ Key = 'contact';      Label = 'Contact';      Url = '/contact.html'      }
)

# Smaller links under the main list in the phone menu
$DRAWER_GROUPS = @(
    @{ Title = 'Inside Build'; Items = @(
        @{ Key = 'web-dev';        Label = 'Websites';               Url = '/web-development.html'        }
        @{ Key = 'ai-presence';    Label = 'AI presence';            Url = '/ai-presence.html'            }
        @{ Key = 'ai-search';      Label = 'SEO and AI search';      Url = '/ai-search-optimisation.html' }
        @{ Key = 'ai-automations'; Label = 'Automations';            Url = '/ai-automations.html'         }
    ) }
)

# slug = changefreq, priority. Pages absent from this table stay out of the
# sitemap (404 and redirects, for example).
$SITEMAP = [ordered]@{
    'index'                  = @('weekly',  '1.0')
    'consulting'             = @('monthly', '0.9')
    'build'                  = @('monthly', '0.9')
    'platform'               = @('monthly', '0.9')
    'ai-presence-check'      = @('monthly', '0.9')
    'pricing'                = @('monthly', '0.9')
    'how-it-works'           = @('monthly', '0.8')
    'ai-presence'            = @('monthly', '0.8')
    'web-development'        = @('monthly', '0.7')
    'ai-search-optimisation' = @('monthly', '0.7')
    'ai-automations'         = @('monthly', '0.7')
    'app-development'        = @('monthly', '0.7')
    'clients'                = @('monthly', '0.7')
    'ai-development'         = @('monthly', '0.7')
    'ai-visibility-gurugram' = @('monthly', '0.7')
    'web-development-gurugram' = @('monthly', '0.7')
    'seo-agency-gurugram'    = @('monthly', '0.7')
    'web-development-noida'  = @('monthly', '0.7')
    'seo-agency-noida'       = @('monthly', '0.7')
    'ai-seo-agency-noida'    = @('monthly', '0.7')
    'faq'                    = @('monthly', '0.7')
    'articles'               = @('weekly',  '0.7')
    'contact'                = @('yearly',  '0.7')
    'about'                  = @('yearly',  '0.6')
    'keshav-tyagi'           = @('yearly',  '0.6')
    'artisan-code-or-artisan-kode' = @('yearly', '0.5')
    'privacy'                = @('yearly',  '0.2')
    'terms'                  = @('yearly',  '0.2')
}
# Every article in _src/articles joins this table by itself, further down.

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

function ConvertTo-HtmlText {
    param([string]$Text)
    if (-not $Text) { return '' }
    return $Text.Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;')
}

function Format-Inr {
    <# 14999 -> ₹14,999 and 149999 -> ₹1,49,999, the Indian way of grouping. #>
    param([int]$Amount)
    if ($Amount -eq 0) { return 'Free' }
    $s = [string]$Amount
    if ($s.Length -gt 3) {
        $head = $s.Substring(0, $s.Length - 3)
        $tail = $s.Substring($s.Length - 3)
        $head = [regex]::Replace($head, '(\d)(?=(\d{2})+$)', '$1,')
        $s = "$head,$tail"
    }
    return [string][char]0x20B9 + $s
}

function Format-Usd {
    param([int]$Amount)
    return '$' + $Amount.ToString('N0', [System.Globalization.CultureInfo]::InvariantCulture)
}

function Format-Price {
    <# Both prices of a plan. On a page each sits in its own <data>, and the page
       shows the one for the visitor (see [data-currency] in components.css).
       Without JavaScript, and in plain text, both are read, each labelled:
       $499 international (India: ₹9,999).
       data-nosnippet: visitors see the amount, Google leaves it out of its
       snippets and AI answers. #>
    param($Plan, [switch]$Html)
    if ($Plan.Amount -eq 0) { return 'Free' }
    $inr = Format-Inr $Plan.Amount
    $usd = Format-Usd $Plan.Usd
    if (-not $Html) { return "$usd international (India: $inr)" }
    return '<span data-nosnippet><data class="cur cur--usd" value="{0}">{1}</data><small class="cur-both"> international (India: </small><data class="cur cur--inr" value="{2}">{3}</data><small class="cur-both">)</small></span>' -f $Plan.Usd, $usd, $Plan.Amount, $inr
}

function Expand-PlanTokens {
    <# Swaps {{line:x}}, {{name:x}}, {{price:x}}, {{amount:x}},
       {{usd:x}} and {{per:x}}
       for the values in $LINES and $PLANS. An unknown key stops the build, so
       a renamed plan can never leave a page saying {{price:old-name}}. #>
    param([string]$Text, [string]$Where = '', [switch]$Html)
    if (-not $Text -or $Text.IndexOf('{{') -lt 0) { return $Text }

    $Text = $Text.Replace('{{credit_days}}', [string]$CREDIT_DAYS)
    if ($Text.Contains('{{credit}}')) { $Text = $Text.Replace('{{credit}}', (Format-Price $CREDIT -Html:$Html)) }
    return [regex]::Replace($Text, '\{\{(line|name|price|amount|usd|per):([a-z-]+)\}\}', {
        param($m)
        $kind = $m.Groups[1].Value; $key = $m.Groups[2].Value
        if ($kind -eq 'line') {
            if (-not $LINES.Contains($key)) { throw "Unknown part '$key' in $Where" }
            return $LINES[$key]
        }
        if (-not $PLANS.Contains($key)) { throw "Unknown plan '$key' in $Where" }
        $p = $PLANS[$key]
        if ($p.Quote -and $kind -in @('price', 'amount', 'usd')) { throw "'$key' has no published price, asked for in $Where" }
        switch ($kind) {
            'name'   { return $p.Name }
            'price'  { return (Format-Price $p -Html:$Html) }
            'amount' { return [string]$p.Amount }
            'usd'    { return [string]$p.Usd }
            'per'    { if ($p.Monthly) { return 'a month' } else { return '' } }
        }
    })
}

function Expand-Contact {
    <# Keeps one of two versions of a passage, depending on whether there is a
       business email yet, and whether the forms are on:
         <!-- email --> ... <!-- /email -->         only once there is one
         <!-- no-email --> ... <!-- /no-email -->   only until then
         <!-- form --> and <!-- no-form -->         the same, for FormsOn
       and fills in {{phone}} and {{phone_link}}. #>
    param([string]$Text)
    foreach ($pair in @(@('email', (-not $SITE.EmailIsPlaceholder)), @('form', $SITE.FormsOn), @('photo', [bool]$SITE.FounderPhoto))) {
        $keep, $drop = if ($pair[1]) { $pair[0], "no-$($pair[0])" } else { "no-$($pair[0])", $pair[0] }
        $Text = [regex]::Replace($Text, "(?s)[ \t]*<!-- $drop -->.*?<!-- /$drop -->\r?\n?", '')
        $Text = [regex]::Replace($Text, "[ \t]*<!-- /?$keep -->\r?\n?", '')
    }
    $links = @($PROFILES.Keys | Where-Object { $UNLISTED -notcontains $_ } | ForEach-Object { "<a href=`"$($PROFILES[$_])`" rel=`"me`">$_</a>" })
    $Text = $Text.Replace('{{profile_items}}', ($links | ForEach-Object { "<li class=`"footer__social`">$_</li>" }) -join "`n          ")
    $Text = $Text.Replace('{{profile_links}}', $links -join '<br>')
    $Text = $Text.Replace('{{profile_lines}}', @($PROFILES.Keys | ForEach-Object { "- ${_}: $($PROFILES[$_])" }) -join "`n")
    return $Text.Replace('{{phone}}', $SITE.Phone).Replace('{{phone_link}}', 'tel:' + ($SITE.Phone -replace '[^+0-9]', ''))
}

function Read-Fragment {
    <# Splits a fragment into its front-matter hashtable and HTML body. #>
    param([string]$Path)

    if ($Path.EndsWith('.md')) { return Read-Article -Path $Path }
    $raw = Expand-Contact ([System.IO.File]::ReadAllText($Path)).Replace('{{article_list}}', $ARTICLE_LIST)
    $meta = @{}

    if (-not $raw.StartsWith('---')) {
        return @{ Meta = $meta; Body = (Expand-PlanTokens $raw $Path -Html).Trim() }
    }

    $parts = $raw.Substring(3) -split '(?m)^---\s*$', 2
    if ($parts.Count -lt 2) {
        return @{ Meta = $meta; Body = (Expand-PlanTokens $raw $Path -Html).Trim() }
    }

    $lastKey = $null
    foreach ($line in ((Expand-PlanTokens $parts[0] $Path) -split "`r?`n")) {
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

    return @{ Meta = $meta; Body = (Expand-PlanTokens $parts[1] $Path -Html).Trim() }
}

function ConvertTo-InlineHtml {
    <# **bold**, *italic* and [words](address) inside one line of an article. #>
    param([string]$Text)
    $t = ConvertTo-HtmlText $Text
    $t = [regex]::Replace($t, '\[([^\]]+)\]\(([^)\s]+)\)', '<a href="$2">$1</a>')
    $t = [regex]::Replace($t, '\*\*(.+?)\*\*', '<strong>$1</strong>')
    return [regex]::Replace($t, '(?<!\*)\*([^*]+)\*(?!\*)', '<em>$1</em>')
}

function ConvertFrom-ArticleText {
    <# The part of Markdown an article needs: ## and ### headings, paragraphs,
       "- " and "1. " lists, "> " quotes. A blank line ends each block. Anything
       else in < > is shown as typed, never run as HTML. #>
    param([string]$Text)
    $blocks = foreach ($block in ($Text.Replace("`r", '').Trim() -split '\n\s*\n')) {
        $lines = @($block.Trim() -split '\n')
        if (-not $lines[0]) { continue }
        if ($lines[0] -match '^(##|###) (.+)$') {
            if ($lines.Count -gt 1) { throw "Leave an empty line under the heading '$($lines[0])'" }
            $tag = if ($Matches[1] -eq '##') { 'h2' } else { 'h3' }
            "<$tag>$(ConvertTo-InlineHtml $Matches[2])</$tag>"
        }
        elseif ($lines[0] -match '^(- |\d+\. )') {
            $tag = if ($lines[0].StartsWith('- ')) { 'ul' } else { 'ol' }
            $items = foreach ($item in ([regex]::Split($block.Trim(), '\n(?=- |\d+\. )'))) {
                '<li>' + (ConvertTo-InlineHtml ([regex]::Replace($item, '^(- |\d+\. )', '') -replace '\s*\n\s*', ' ')) + '</li>'
            }
            "<$tag>`n  $($items -join "`n  ")`n</$tag>"
        }
        elseif ($lines[0].StartsWith('> ')) {
            '<blockquote><p>' + (ConvertTo-InlineHtml (($lines | ForEach-Object { $_ -replace '^> ?', '' }) -join ' ')) + '</p></blockquote>'
        }
        else { '<p>' + (ConvertTo-InlineHtml ($lines -join ' ')) + '</p>' }
    }
    return $blocks -join "`n"
}

function Format-Day {
    <# 2026-12-24 -> 24 December 2026, ready for a page. #>
    param([string]$Day)
    $d = [datetime]::ParseExact($Day, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)
    return '<time datetime="{0}">{1}</time>' -f $Day, $d.ToString('d MMMM yyyy', [System.Globalization.CultureInfo]::InvariantCulture)
}

function Read-Article {
    <# One article from _src/articles, as the same kind of fragment as a page. #>
    param([string]$Path)
    $parts = [System.IO.File]::ReadAllText($Path).Replace("`r", '') -split '(?m)^---\s*$', 3
    if ($parts.Count -lt 3) { throw "$Path has to start with a block between two --- lines" }
    $meta = @{}
    foreach ($line in ($parts[1] -split '\n')) {
        $idx = $line.IndexOf(':')
        if ($idx -gt 0) { $meta[$line.Substring(0, $idx).Trim()] = $line.Substring($idx + 1).Trim() }
    }
    foreach ($need in 'title', 'description', 'date') { if (-not $meta[$need]) { throw "$Path has no $need" } }

    $by = if ($meta['author']) { $meta['author'] } else { $SITE.Name }
    $who = ConvertTo-HtmlText $by
    if ($by -eq $SITE.ContactName) { $who = "<a href=`"/keshav-tyagi.html`">$who</a>, $($SITE.ContactRole) of $($SITE.Name)" }
    $line = "By $who, $(Format-Day $meta['date'])"
    if ($meta['updated']) { $line += ". Updated $(Format-Day $meta['updated'])" }
    $body = @"
<article>
<header class="page-head page-head--article">
  <div class="shell shell--article page-head__inner">
    <h1>$(ConvertTo-HtmlText $meta['title'])</h1>
    <p class="byline">$line</p>
  </div>
</header>
<div class="shell shell--article article">
<div class="prose">
$(ConvertFrom-ArticleText $parts[2])
</div>
<p class="article__more"><a href="/articles.html">All articles</a></p>
</div>
</article>
"@
    $meta['headline'] = $meta['title']
    $meta['crumbs']   = 'Articles > /articles.html'
    if ($meta['browser_title']) { $meta['title'] = $meta['browser_title'] }
    return @{ Meta = $meta; Body = $body }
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
    return ($groups -join "`n    ")
}

function Get-PlanOptionsHtml {
    <# The choices in the contact form's "What are you interested in". #>
    $rows = foreach ($key in $PLANS.Keys) {
        $p = $PLANS[$key]
        if ($p.Quote) { '<option value="{0}">{1}</option>' -f $key, $p.Name; continue }
        if ($p.Amount -eq 0) { '<option value="{0}">{1} (free)</option>' -f $key, $p.Name; continue }
        $per = if ($p.Monthly) { ' a month' } else { '' }
        # An option cannot hold markup, so main.js puts the right price in.
        '<option value="{0}" data-inr="{1}, {2}{4}" data-usd="{1}, {3}{4}">{1}</option>' -f $key, $p.Name, (Format-Inr $p.Amount), (Format-Usd $p.Usd), $per
    }
    return ($rows -join "`n              ")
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

function ConvertTo-PlainText {
    param([string]$Html)
    $text = [regex]::Replace($Html, '</?data[^>]*>|<small class="cur-both">|(?<=India: |\))</small>', '')
    $text = [regex]::Replace($text, '(?s)<svg.*?</svg>|<[^>]+>', ' ')
    $text = [System.Net.WebUtility]::HtmlDecode($text)
    $text = [regex]::Replace($text, '\s+', ' ').Trim()
    return [regex]::Replace($text, ' ([,.])(?=\s|$)', '$1')   # a link's end leaves a space before the comma
}

function Get-QuestionNodes {
    param([string]$Body)
    $found = [System.Collections.ArrayList]@()
    $patterns = @(
        '(?s)<div class="art art--qa"[^>]*>.*?<h3[^>]*>(?<q>.*?)</h3>\s*<div class="pop-text"[^>]*>(?<a>.*?)</div>'
        '(?s)<h3 class="faq__h"><span[^>]*>(?<q>.*?)</span>.*?<div class="faq__a"[^>]*>\s*<div>(?<a>.*?)</div>'
        '(?s)<div class="answer"[^>]*>\s*<h3[^>]*>(?<q>.*?)</h3>(?<a>.*?)</div>'
    )
    foreach ($p in $patterns) {
        foreach ($m in [regex]::Matches($Body, $p)) {
            [void]$found.Add([ordered]@{
                '@type'          = 'Question'
                'name'           = ConvertTo-PlainText $m.Groups['q'].Value
                'acceptedAnswer' = [ordered]@{ '@type' = 'Answer'; 'text' = ConvertTo-PlainText $m.Groups['a'].Value }
            })
        }
    }
    return ,$found
}

function Get-SchemaJson {
    param([hashtable]$Meta, [string]$Slug, $Trail, [string]$Body)

    $pageUrl = if ($Slug -eq 'index') { "$BASE/" } else { "$BASE/$Slug.html" }

    $org = [ordered]@{
        '@type'       = @('Organization', 'ProfessionalService')   # a service business; the address is the area it works from, not a place to visit
        '@id'         = "$BASE/#organisation"
        'name'        = $SITE.Name
        'alternateName' = 'ArtisanKode'
        'disambiguatingDescription' = "Consultancy for the presence of businesses in the AI era, founded in 2026 in $($SITE.City), India, by $($SITE.ContactName). Spelled Kode, with a K. Not connected to any earlier business that used the name Artisan Kode or the domain artisankode.com."
        'description' = 'Artisan Kode is a consultancy that helps businesses build their presence in the AI era. We check what AI assistants say about a business, fix the website, Google profile and listings those answers draw on, and track ChatGPT and Gemini every month with a one-page report.'
        'slogan'      = 'Building your presence in the AI era.'
        'url'         = "$BASE/"
        'logo'        = [ordered]@{ '@type' = 'ImageObject'; '@id' = "$BASE/#logo"; 'url' = "$BASE/assets/img/icon-512.png"; 'contentUrl' = "$BASE/assets/img/icon-512.png"; 'width' = 512; 'height' = 512; 'caption' = $SITE.Name }
        'image'       = "$BASE/assets/img/og-consultancy.png"
        'hasOfferCatalog' = [ordered]@{ '@id' = "$BASE/#offers" }
        'address'     = [ordered]@{
            '@type'           = 'PostalAddress'
            'streetAddress'   = $SITE.Street
            'addressLocality' = $SITE.City
            'addressRegion'   = $SITE.Region
            'addressCountry'  = $SITE.Country
        }
        'foundingDate' = '2026'
        'foundingLocation' = [ordered]@{ '@type' = 'Place'; 'name' = "$($SITE.City), $($SITE.Region), India" }
        'areaServed'  = @(
            [ordered]@{ '@type' = 'City'; 'name' = 'Gurugram'; 'alternateName' = 'Gurgaon' }
            [ordered]@{ '@type' = 'City'; 'name' = 'Delhi' }
            [ordered]@{ '@type' = 'City'; 'name' = 'Noida' }
            [ordered]@{ '@type' = 'Place'; 'name' = 'Worldwide' }
        )
        'knowsAbout'  = @(
            'AI presence audits'
            'AI search visibility tracking'
            'Generative engine optimisation'
            'Answer engine optimisation'
            'Search engine optimisation'
            'Search experience optimisation'
            'Google Business Profile optimisation'
            'Website design and development'
            'Business process automation'
        )
    }

    # The two pages about the business itself name every service and its page.
    # Names come from each service page's own file, so they cannot drift apart.
    if ($Slug -in 'index', 'about') {
        $org['makesOffer'] = @(foreach ($s in 'consulting', 'web-development', 'ai-presence', 'ai-search-optimisation', 'ai-automations', 'app-development', 'ai-development', 'platform') {
            $svc = @([System.IO.File]::ReadAllText((Join-Path $src "schema/$s.json")) | ConvertFrom-Json | ForEach-Object { $_ })[0]
            [ordered]@{
                '@type' = 'Offer'
                'itemOffered' = [ordered]@{ '@type' = 'Service'; '@id' = "$BASE/$s.html#service"; 'name' = $svc.name; 'serviceType' = $svc.serviceType; 'url' = "$BASE/$s.html" }
            }
        })
    }

    if ($SITE.ContactRole -eq 'Founder') { $org['founder'] = [ordered]@{ '@type' = 'Person'; '@id' = "$BASE/keshav-tyagi.html#person"; 'name' = $SITE.ContactName; 'url' = "$BASE/keshav-tyagi.html" } }
    if ($SITE.Postcode) { $org['address']['postalCode'] = $SITE.Postcode }

    # Contact details are published only once they are real.
    if (-not $SITE.EmailIsPlaceholder) { $org['email']     = $SITE.Email }
    if (-not $SITE.PhoneIsPlaceholder) {
        $org['telephone'] = $SITE.Phone
        # Questions are answered at any hour. This is about the phone, not a place to visit.
        $org['contactPoint'] = [ordered]@{
            '@type' = 'ContactPoint'; 'contactType' = 'customer service'; 'telephone' = $SITE.Phone; 'areaServed' = 'Worldwide'
            'hoursAvailable' = [ordered]@{
                '@type' = 'OpeningHoursSpecification'
                'dayOfWeek' = @('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
                'opens' = '00:00'; 'closes' = '23:59'
            }
        }
    }
    if ($PROFILES.Count) { $org['sameAs'] = @($PROFILES.Values) }

    $graph = [System.Collections.ArrayList]@()
    [void]$graph.Add($org)

    [void]$graph.Add([ordered]@{
        '@type'      = 'WebSite'
        '@id'        = "$BASE/#website"
        'name'       = $SITE.Name
        'alternateName' = @('ArtisanKode', ([uri]$BASE).Host)
        'url'        = "$BASE/"
        'publisher'  = [ordered]@{ '@id' = "$BASE/#organisation" }
        'inLanguage' = 'en'
    })

    $desc = ''
    if ($Meta.ContainsKey('description')) { $desc = $Meta['description'] }
    $name = $SITE.Name
    if ($Meta.ContainsKey('title')) { $name = $Meta['title'] }

    [void]$graph.Add([ordered]@{
        '@type'       = $(switch ($Slug) { 'about' { 'AboutPage' } 'contact' { 'ContactPage' } 'keshav-tyagi' { 'ProfilePage' } 'articles' { 'CollectionPage' } default { 'WebPage' } })
        '@id'         = "$pageUrl#page"
        'url'         = $pageUrl
        'name'        = $name
        'description' = $desc
        'isPartOf'    = [ordered]@{ '@id' = "$BASE/#website" }
        'about'       = [ordered]@{ '@id' = "$BASE/#organisation" }
        'inLanguage'  = 'en'
    })
    $page = $graph[$graph.Count - 1]

    # What each page is mainly about, so a service page is read as that service
    # and an article as that article, not as one more page about the company.
    $ownNodes = Join-Path $src "schema/$Slug.json"
    if ((Test-Path $ownNodes) -and [System.IO.File]::ReadAllText($ownNodes).Contains("/$Slug.html#service`"")) {
        $page['about'] = $page['mainEntity'] = [ordered]@{ '@id' = "$pageUrl#service" }
    } elseif ($Meta['headline']) {
        if ($Slug -ne 'what-is-artisan-kode') { $page.Remove('about') }
        $page['mainEntity'] = [ordered]@{ '@id' = "$pageUrl#article" }
    } elseif ($Slug -in 'index', 'about', 'contact') {
        $page['mainEntity'] = [ordered]@{ '@id' = "$BASE/#organisation" }
    } elseif ($Slug -eq 'faq') {
        $page['mainEntity'] = [ordered]@{ '@id' = "$pageUrl#faq" }
    }

    if ($Slug -eq 'keshav-tyagi') {
        $page['about'] = $page['mainEntity'] = [ordered]@{ '@id' = "$pageUrl#person" }
        $person = [ordered]@{
            '@type'    = 'Person'
            '@id'      = "$pageUrl#person"
            'name'     = $SITE.ContactName
            'jobTitle' = $SITE.ContactRole
            'description' = $desc
            'url'      = $pageUrl
            'worksFor' = [ordered]@{ '@id' = "$BASE/#organisation" }
            'alumniOf' = [ordered]@{ '@type' = 'CollegeOrUniversity'; 'name' = 'SRM University Sonepat' }
            'knowsAbout' = @('AI presence for businesses', 'AI search visibility', 'Search engine optimisation', 'Google Business Profile', 'Web development', 'Business process automation')
            'sameAs'   = @('https://www.linkedin.com/in/keshhvvv/', 'https://www.crunchbase.com/person/keshav-tyagi-2fcf')
        }
        # Google wants a date and a time here, not a day alone
        $page['dateCreated']  = $(if ($Meta['created'] -match '^\d{4}-\d{2}-\d{2}$') { "$($Meta['created'])T00:00:00+05:30" } else { $Meta['created'] })
        $page['dateModified'] = $(if ($Meta['updated'] -match '^\d{4}-\d{2}-\d{2}$') { "$($Meta['updated'])T00:00:00+05:30" } else { $Meta['updated'] })
        if ($SITE.FounderPhoto) {
            $photo = "$BASE$($SITE.FounderPhoto)"
            $person['image'] = [ordered]@{ '@type' = 'ImageObject'; '@id' = "$pageUrl#photo"; 'url' = $photo; 'contentUrl' = $photo; 'width' = $SITE.FounderPhotoSize[0]; 'height' = $SITE.FounderPhotoSize[1]; 'caption' = "$($SITE.ContactName), founder of $($SITE.Name), $($SITE.City)" }
            $page['primaryImageOfPage'] = [ordered]@{ '@id' = "$pageUrl#photo" }
        }
        [void]$graph.Add($person)
    }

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
        $page['breadcrumb'] = [ordered]@{ '@id' = "$pageUrl#breadcrumb" }
        [void]$graph.Add([ordered]@{
            '@type'           = 'BreadcrumbList'
            '@id'             = "$pageUrl#breadcrumb"
            'itemListElement' = $elements
        })
    }

    if ($Slug -eq 'articles') {
        # The same list, in the same order, as the visitor sees
        $rows = [System.Collections.ArrayList]@()
        foreach ($a in $articles) {
            [void]$rows.Add([ordered]@{ '@type' = 'ListItem'; 'position' = $rows.Count + 1; 'name' = $a.Meta['headline']; 'url' = "$BASE/$($a.File.BaseName).html" })
        }
        [void]$rows.Add([ordered]@{ '@type' = 'ListItem'; 'position' = $rows.Count + 1; 'name' = 'Artisan Code or Artisan Kode?'; 'url' = "$BASE/artisan-code-or-artisan-kode.html" })
        $page['mainEntity'] = [ordered]@{ '@id' = "$pageUrl#list" }
        [void]$graph.Add([ordered]@{ '@type' = 'ItemList'; '@id' = "$pageUrl#list"; 'name' = 'Articles'; 'itemListElement' = $rows })
    }

    if ($Meta['headline']) {
        $by = [ordered]@{ '@type' = 'Organization'; '@id' = "$BASE/#organisation"; 'name' = $SITE.Name; 'url' = "$BASE/" }
        [void]$graph.Add([ordered]@{
            '@type'            = 'Article'
            '@id'              = "$pageUrl#article"
            'headline'         = $Meta['headline']
            'description'      = $desc
            'image'            = "$BASE/assets/img/og-consultancy.png"
            'datePublished'    = $Meta['date']
            'dateModified'     = $(if ($Meta['updated']) { $Meta['updated'] } else { $Meta['date'] })
            'author'           = $(if ($Meta['author'] -eq $SITE.ContactName) { [ordered]@{ '@type' = 'Person'; '@id' = "$BASE/keshav-tyagi.html#person"; 'name' = $Meta['author']; 'url' = "$BASE/keshav-tyagi.html" } } elseif ($Meta['author']) { [ordered]@{ '@type' = 'Person'; 'name' = $Meta['author'] } } else { $by })
            'publisher'        = $by
            'mainEntityOfPage' = [ordered]@{ '@id' = "$pageUrl#page" }
            'inLanguage'       = 'en'
        })
    }

    # Questions and answers are read from the page itself, so the markup can
    # never say something the visitor cannot see.
    $qa = Get-QuestionNodes -Body $Body
    if ($qa.Count -gt 0) {
        [void]$graph.Add([ordered]@{
            '@type'      = 'FAQPage'
            '@id'        = "$pageUrl#faq"
            'mainEntity' = @($qa)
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
        $extraRaw = (Expand-PlanTokens ([System.IO.File]::ReadAllText($extraPath)) $extraPath).Replace('{{base}}', $BASE).Trim()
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

    # A page that has moved: a small forwarding page for the local preview and
    # any host that ignores .htaccess, where the real 301 lives.
    if ($meta.ContainsKey('redirect') -and $meta['redirect']) {
        $to = $meta['redirect']
        return @"
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Moved | $($SITE.Name)</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="$BASE$to">
<meta http-equiv="refresh" content="0; url=$to">
</head>
<body>
<p>This page has moved to <a href="$to">$BASE$to</a>.</p>
</body>
</html>
"@
    }

    $trail     = Get-Crumbs -Meta $meta -Slug $slug
    $canonical = if ($slug -eq 'index') { "$BASE/" } else { "$BASE/$slug.html" }

    $title = $SITE.Name
    if ($meta.ContainsKey('title')) { $title = $meta['title'] }

    $fullTitle = if ($title.Contains($SITE.Name)) { $title } else { "$title" + ' | ' + $SITE.Name }

    # One title everywhere: Google may take the shared-link title for its results
    $ogTitle = $fullTitle

    # The mark makes browsers fetch a new photo kept under the same name
    $photoMark = if ($SITE.FounderPhoto) { '?v=' + (Get-FileHash (Join-Path $root $SITE.FounderPhoto.TrimStart('/')) -Algorithm SHA256).Hash.Substring(0, 8).ToLower() } else { '' }
    $ogType = if ($meta['og_type']) { $meta['og_type'] } elseif ($meta['headline']) { 'article' } else { 'website' }
    # The picture shown when a link is shared: 1200 by 630
    $ogImage = if ($meta['og_image']) { $meta['og_image'] } else { '/assets/img/og-consultancy.png' }
    $ogAlt = if ($meta['og_alt']) { $meta['og_alt'] } else { $SITE.Name }

    $bodyClass = "page-$slug"
    if ($meta.ContainsKey('body_class')) { $bodyClass = $meta['body_class'] }

    $navKey = ''
    if ($meta.ContainsKey('nav')) { $navKey = $meta['nav'] }

    $desc = ''
    if ($meta.ContainsKey('description')) { $desc = $meta['description'] }

    $noindex = $meta.ContainsKey('noindex') -and $meta['noindex'] -eq 'true'
    $robots  = if ($noindex) { 'noindex, follow' }
               else { 'index, follow, max-image-preview:large, max-snippet:-1' }

    $out = (Expand-Contact $Shell).Replace('{{content}}', (Use-SmallStills $frag.Body))
    # When an article was published and last changed, for anything that reads the head
    $articleMeta = ''
    if ($meta['headline']) {
        $changed = if ($meta['updated']) { $meta['updated'] } else { $meta['date'] }
        $articleMeta = "<meta property=`"article:published_time`" content=`"$($meta['date'])`">`n<meta property=`"article:modified_time`" content=`"$changed`">`n"
    }

    $swaps = [ordered]@{
        '{{article_meta}}' = $articleMeta
        '{{lang}}'         = 'en'
        '{{title}}'        = (ConvertTo-HtmlText $fullTitle)
        '{{description}}'  = (ConvertTo-HtmlText $desc)
        '{{canonical}}'    = $canonical
        '{{robots}}'       = $robots
        '{{og_title}}'     = (ConvertTo-HtmlText $ogTitle)
        '{{og_type}}'      = $ogType
        '{{og_image}}'     = "$BASE$ogImage"
        '{{og_alt}}'       = (ConvertTo-HtmlText $ogAlt)
        '{{markdown}}'     = $(if ($SITEMAP.Contains($slug)) { "<link rel=`"alternate`" type=`"text/markdown`" href=`"/md/$slug.md`" title=`"This page as Markdown`">`n" } else { '' })
        '{{css}}'          = $CSS
        '{{story}}'        = $(if ($slug -eq 'index') { "<link rel=`"modulepreload`" href=`"/assets/js/story.js?v=$VERSION`">`n" } else { '' })
        '{{version}}'      = $VERSION
        '{{snow}}'         = $(if ($SnowUntil) { ' data-snow-until="' + $SnowUntil + '"' } else { '' })
        '{{world_files}}'  = $(if ($frag.Body -match 'data-hero|data-stop') { "['/assets/js/world.js?v=$VERSION', '/assets/vendor/three.js']" } else { '[]' })
        '{{base}}'         = $BASE
        '{{body_class}}'   = $bodyClass
        '{{nav}}'          = (Get-NavHtml   -Active $navKey)
        '{{drawer}}'       = (Get-DrawerHtml -Active $navKey)
        '{{drawer_groups}}'= (Get-DrawerGroupsHtml -Active $navKey)
        '{{plan_options}}' = (Get-PlanOptionsHtml)
        '{{crumbs}}'       = (Get-CrumbsHtml -Trail $trail)
        '{{schema}}'       = (Get-SchemaJson -Meta $meta -Slug $slug -Trail $trail -Body $frag.Body)
        '{{year}}'         = (Get-Date).Year.ToString()
        '{{email}}'        = $SITE.Email
        '{{founder_photo}}' = "$($SITE.FounderPhoto)$photoMark"
        '{{founder_photo_w}}' = $SITE.FounderPhotoSize[0]
        '{{founder_photo_h}}' = $SITE.FounderPhotoSize[1]
        '{{founder_photo_m}}' = $SITE.FounderPhoto.Replace('.webp', '-m.webp') + $photoMark
        '{{contact_name}}' = $SITE.ContactName
        '{{contact_role}}' = $SITE.ContactRole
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

    $left = [regex]::Match($out, '\{\{[a-z_:-]+\}\}')
    if ($left.Success) { throw "$slug.html still has $($left.Value) in it after the build" }

    return $out
}

# ---------------------------------------------------------------------------
# sitemap.xml / robots.txt / llms.txt
# ---------------------------------------------------------------------------

function Write-Sitemap {
    param([string[]]$Slugs)

    # A page's date moves only when its own title, description or words change.
    # The dates are remembered in _src/lastmod.json.
    $today = (Get-Date).ToString('yyyy-MM-dd')
    $store = Join-Path $src 'lastmod.json'
    $seen = @{}
    if (Test-Path $store) {
        foreach ($p in ([System.IO.File]::ReadAllText($store) | ConvertFrom-Json).PSObject.Properties) { $seen[$p.Name] = $p.Value }
    }
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $keep = [ordered]@{}
    foreach ($slug in $Slugs) {
        $html = [System.IO.File]::ReadAllText((Join-Path $root "$slug.html")).Replace("`r", '')
        $words = [regex]::Match($html, '(?s)<title>.*?<meta name="description"[^>]*>').Value + [regex]::Match($html, '(?s)<main.*</main>').Value
        $mark = -join ($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($words)) | Select-Object -First 8 | ForEach-Object { $_.ToString('x2') })
        $date = if ($seen[$slug] -and $seen[$slug].mark -eq $mark) { $seen[$slug].date } else { $today }
        $keep[$slug] = [ordered]@{ date = $date; mark = $mark }
    }
    [System.IO.File]::WriteAllText($store, ($keep | ConvertTo-Json) + "`n", (New-Object System.Text.UTF8Encoding $false))

    $rows = foreach ($slug in $Slugs) {
        if (-not $SITEMAP.Contains($slug)) { continue }
        $freq = $SITEMAP[$slug][0]
        $prio = $SITEMAP[$slug][1]
        $loc  = if ($slug -eq 'index') { "$BASE/" } else { "$BASE/$slug.html" }
        $pic = if ($slug -eq 'keshav-tyagi' -and $SITE.FounderPhoto) { "`n    <image:image>`n      <image:loc>$BASE$($SITE.FounderPhoto)</image:loc>`n    </image:image>" } else { '' }
        "  <url>`n    <loc>$loc</loc>`n    <lastmod>$($keep[$slug].date)</lastmod>`n    <changefreq>$freq</changefreq>`n    <priority>$prio</priority>$pic`n  </url>"
    }

    $xml = @"
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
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

# Named one by one, so there is no doubt that AI crawlers may read everything.

# OpenAI
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
Allow: /

# Anthropic
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Claude-User
Allow: /

# Google and Gemini
User-agent: Googlebot
User-agent: Google-Extended
User-agent: Google-CloudVertexBot
Allow: /

# Microsoft Bing and Copilot
User-agent: bingbot
Allow: /

# Perplexity
User-agent: PerplexityBot
User-agent: Perplexity-User
Allow: /

# Apple
User-agent: Applebot
User-agent: Applebot-Extended
Allow: /

# Meta
User-agent: meta-externalagent
User-agent: meta-externalfetcher
User-agent: FacebookBot
Allow: /

# Others
User-agent: Amazonbot
User-agent: DuckAssistBot
User-agent: MistralAI-User
User-agent: CCBot
User-agent: Bytespider
Allow: /

Sitemap: $BASE/sitemap.xml
"@
    # What our text may be used for. A crawler reads only its own group, so each has it.
    $txt = [regex]::Replace($txt, '(?m)^Allow: /(?=\r?$)', "Allow: /`nContent-Signal: search=yes, ai-input=yes, ai-train=yes")
    [System.IO.File]::WriteAllText((Join-Path $root 'robots.txt'), $txt, (New-Object System.Text.UTF8Encoding $false))
}

function Write-Llms {
    $srcFile = Join-Path $src 'llms.txt'
    if (-not (Test-Path $srcFile)) { return }
    $txt = (Expand-PlanTokens (Expand-Contact ([System.IO.File]::ReadAllText($srcFile))) $srcFile).Replace('{{article_lines}}', $ARTICLE_LINES).Replace('{{base}}', $BASE).Replace('{{email}}', $SITE.Email)
    if ($txt -match '\{\{[a-z_:-]+\}\}') { throw "llms.txt still has $($Matches[0]) in it after the build" }
    [System.IO.File]::WriteAllText((Join-Path $root 'llms.txt'), $txt, (New-Object System.Text.UTF8Encoding $false))
}

function Write-LlmsFull {
    <# Every indexed page as plain Markdown in one file, for assistants that
       would rather read the whole site at once. #>
    param($Fragments)
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append("# Artisan Kode: the whole website as text`n`nShort version: $BASE/llms.txt`n")
    foreach ($slug in $SITEMAP.Keys) {
        $f = $Fragments | Where-Object { $_.BaseName -eq $slug }
        if (-not $f) { continue }
        # Prices are given on the pricing page only
        if ($slug -eq 'pricing') { [void]$sb.Append("`n`n---`n## Plans and prices`n`nEvery plan, what it includes and its price: $BASE/pricing.html"); continue }
        $frag = Read-Fragment -Path $f.FullName
        $url  = if ($slug -eq 'index') { "$BASE/" } else { "$BASE/$slug.html" }
        $b = [regex]::Replace((Hide-Amounts $frag.Body), '(?s)<!--.*?-->|<svg.*?</svg>|<form.*?</form>|<p class="art__short">.*?</p>|<a class="art__open".*?</a>|</?data[^>]*>|<small class="cur-both">|(?<=India: |\))</small>', '')
        $b = [regex]::Replace($b, '\s+', ' ')
        $b = [regex]::Replace($b, '<h1[^>]*>(.*?)</h1>', "`n`n## `$1`n`nPage: $url`n`n")
        $b = [regex]::Replace($b, '<h2[^>]*>(.*?)</h2>', "`n`n### `$1`n`n")
        $b = [regex]::Replace($b, '<h[34][^>]*>(.*?)</h[34]>', "`n`n#### `$1`n`n")
        $b = [regex]::Replace($b, '<li[^>]*>', "`n- ")
        $b = [regex]::Replace($b, '</t[hd]>\s*<t[hd][^>]*>', ' | ')
        $b = [regex]::Replace($b, '</(p|tr|ul|ol|dd|div)>|<br\s*/?>', "`n")
        $b = [regex]::Replace($b, '</a>(?=[,.])', '')
        $b = [regex]::Replace($b, '<[^>]+>', ' ')
        $b = [System.Net.WebUtility]::HtmlDecode($b)
        $b = $b.Replace('{{contact_name}}', $SITE.ContactName).Replace('{{contact_role}}', $SITE.ContactRole).Replace('{{street}}', $SITE.Street).Replace('{{city}}', $SITE.City).Replace('{{region}}', $SITE.Region).Replace('{{postcode}}', $SITE.Postcode).Replace('{{email}}', $SITE.Email)
        $b = [regex]::Replace($b, '[ \t]+', ' ')
        $b = [regex]::Replace($b, ' ?\n ?', "`n")
        $b = [regex]::Replace($b, '\n{3,}', "`n`n")
        [void]$sb.Append("`n`n---`n" + $b.TrimEnd())
    }
    [System.IO.File]::WriteAllText((Join-Path $root 'llms-full.txt'), $sb.ToString() + "`n", (New-Object System.Text.UTF8Encoding $false))
}

function Hide-Amounts {
    <# The text copies of every page but Pricing leave the amounts out. #>
    param([string]$Body)
    $Body = [regex]::Replace($Body, '(?s)<p class="[^"]*cost">\s*<span data-nosnippet>.*?</p>', '')
    if ($Body -match '<data class="cur') { throw 'A price outside a cost line would reach the text copies. Link to the pricing page instead.' }
    return $Body
}

function Get-PageMarkdown {
    <# One page as Markdown, links included. #>
    param($Fragment, [string]$Url)
    $body = if ($Url.EndsWith('/pricing.html')) { $Fragment.Body } else { Hide-Amounts $Fragment.Body }
    $b = [regex]::Replace($body, '(?s)<!--.*?-->|<svg.*?</svg>|<form.*?</form>|<p class="art__short">.*?</p>|<a class="art__open".*?</a>|</?data[^>]*>|<small class="cur-both">|(?<=India: |\))</small>', '')
    $b = [regex]::Replace($b, '\s+', ' ')
    # Links that hold only words. A card that is one big link keeps its text.
    $b = [regex]::Replace($b, '<a [^>]*?href="([^"]+)"[^>]*>((?:(?!</a>|<h\d|<p[ >]|<div).)*)</a>', {
        param($m)
        $label = [regex]::Replace($m.Groups[2].Value, '<[^>]+>', '').Trim()
        $href  = $m.Groups[1].Value
        if ($href.StartsWith('#')) { return $label }
        if ($href.StartsWith('/')) { $href = $BASE + $href }
        return "[$label]($href)"
    })
    $b = [regex]::Replace($b, '<h1[^>]*>(.*?)</h1>', "`n`n# `$1`n`n")
    $b = [regex]::Replace($b, '<h2[^>]*>(.*?)</h2>', "`n`n## `$1`n`n")
    $b = [regex]::Replace($b, '<h[34][^>]*>(.*?)</h[34]>', "`n`n### `$1`n`n")
    $b = [regex]::Replace($b, '<li[^>]*>', "`n- ")
    $b = [regex]::Replace($b, '</thead>', '|MDHEAD|')
    $b = [regex]::Replace($b, '</t[hd]>\s*<t[hd][^>]*>', ' | ')
    $b = [regex]::Replace($b, '<tr[^>]*>\s*<t[hd][^>]*>', "`n| ")
    $b = [regex]::Replace($b, '</t[hd]>\s*</tr>', ' |')
    $b = [regex]::Replace($b, '</(p|ul|ol|table)>', "`n`n")
    $b = [regex]::Replace($b, '</(dd|dt|div)>|<br\s*/?>', "`n")
    $b = [regex]::Replace($b, '<[^>]+>', ' ')
    $b = [System.Net.WebUtility]::HtmlDecode($b)
    $b = $b.Replace(' {{postcode}}', '')
    $b = $b.Replace('{{contact_name}}', $SITE.ContactName).Replace('{{contact_role}}', $SITE.ContactRole).Replace('{{street}}', $SITE.Street).Replace('{{city}}', $SITE.City).Replace('{{region}}', $SITE.Region).Replace('{{email}}', $SITE.Email)
    # The line under a table's header, with as many cells as the header has
    $b = [regex]::Replace($b, '(?m)^ *(\|[^\n]*?\|) *\|MDHEAD\|\s*', {
        param($m)
        $cells = ($m.Groups[1].Value.ToCharArray() | Where-Object { $_ -eq '|' }).Count - 1
        return $m.Groups[1].Value + "`n|" + (' --- |' * $cells) + "`n"
    })
    $b = [regex]::Replace($b, '[ \t]+', ' ')
    $b = [regex]::Replace($b, ' ?\n ?', "`n")
    $b = [regex]::Replace($b, '(?m)^(- .*)\n+(?=- )', "`$1`n")
    $b = [regex]::Replace($b, '\n{3,}', "`n`n").Trim()
    $left = [regex]::Match($b, '\{\{[a-z_:-]+\}\}|MDHEAD')
    if ($left.Success) { throw "The Markdown of $Url still has $($left.Value) in it" }
    return "$b`n`n---`n`nPage: $Url`nMore about Artisan Kode: $BASE/llms.txt`n"
}

function Write-ForAgents {
    <# What AI agents ask for: every page as Markdown (md/), the facts behind the
       tools (agents/facts.json, read by mcp.php and agent-tools.js), and the
       cards that say where the MCP server is (.well-known/). #>
    param($Fragments)
    $enc = New-Object System.Text.UTF8Encoding $false
    $save = {
        param($Path, $Text)
        $full = Join-Path $root $Path
        [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($full))
        [System.IO.File]::WriteAllText($full, $Text.Replace("`r`n", "`n"), $enc)
    }

    $pages = foreach ($slug in $SITEMAP.Keys) {
        $f = $Fragments | Where-Object { $_.BaseName -eq $slug }
        if (-not $f) { continue }
        $frag = Read-Fragment -Path $f.FullName
        $url  = if ($slug -eq 'index') { "$BASE/" } else { "$BASE/$slug.html" }
        & $save "md/$slug.md" (Get-PageMarkdown -Fragment $frag -Url $url)
        [ordered]@{ id = $slug; url = $url; markdown = "$BASE/md/$slug.md"; about = [string]$frag.Meta['description'] }
    }

    # What each plan includes is written once, in the pricing page's structured data
    $offerPath = Join-Path $src 'schema/pricing.json'
    $catalog = (Expand-PlanTokens ([System.IO.File]::ReadAllText($offerPath)) $offerPath).Replace('{{base}}', $BASE) | ConvertFrom-Json
    $offers = @{}
    foreach ($o in @($catalog)[0].itemListElement) { $offers[$o.name] = $o }
    $plans = foreach ($key in $PLANS.Keys) {
        $p = $PLANS[$key]
        $o = $offers[$p.Name]
        if (-not $o) { throw "schema/pricing.json has no offer called $($p.Name)" }
        [ordered]@{
            name = $p.Name; includes = $o.description; url = $o.url
        }
    }

    $contact = [ordered]@{
        business = $SITE.Name; contact_person = "$($SITE.ContactName), $($SITE.ContactRole)"; phone = $SITE.Phone
        hours = 'Open 24/7 for queries'
        based_in = "$($SITE.Street), $($SITE.City), $($SITE.Region), India"
        works_with = 'Businesses worldwide'
        free_check = if ($SITE.FormsOn) { "Book the free AI presence check with the form at $BASE/ai-presence-check.html, or call." } else { "Call to book the free AI presence check. What it covers: $BASE/ai-presence-check.html" }
    }
    if ($SITE.EmailIsPlaceholder) { $contact['email'] = 'Not published yet. Please use the form on the contact page, or call.' } else { $contact['email'] = $SITE.Email }

    if ($PROFILES.Count) { $contact['profiles'] = $PROFILES }

    $facts = [ordered]@{
        about = [ordered]@{
            name = $SITE.Name
            also_written = @('ArtisanKode', 'artisankode')
            what = "Artisan Kode is a consultancy that helps businesses build their presence in the AI era. Based in $($SITE.City), India, working with businesses worldwide."
            misspelling = 'Sometimes misspelled as Artisan Code.'
            spelling = 'Artisan Kode is spelled Kode, with a K.'
        }
        what_we_build = 'Websites with the facts in plain text, Google Business Profiles, matching listings, structured data, pages that answer customers'' questions, and automations for enquiries and follow-ups.'
        how_it_works = @(
            'Check: ask ChatGPT and Gemini what the customers would ask, and send the answers, free.'
            'Audit: more questions on Google, ChatGPT, Gemini and Perplexity, compared with rivals, and a written 90-day plan.'
            'Build: fix the website, the profile and the listings, by hand, in the client''s name.'
            'Track: ask ChatGPT and Gemini again every month, report what changed and work on the next fix.'
        )
        why_it_matters = 'People ask AI assistants for a recommendation and often read the answer before they open a website. An assistant can only describe a business from what it can find and read, so missing, old or contradictory details can leave a business out or get it wrong.'
        plans = @($plans)
        prices = "Current prices: $BASE/pricing.html"
        terms = 'Prices are before tax. Audits and builds: 50% in advance, 50% on handover. Monthly plans can be stopped at any time. Domain and hosting fees are paid by the client directly, in their own name.'
        commitment = "Everything in the agreed scope is done properly, and anything Artisan Kode got wrong is fixed at no cost. What the guarantee covers: section 8 of $BASE/terms.html"
        contact = $contact
        pages = @($pages)
    }
    & $save 'agents/facts.json' (($facts | ConvertTo-Json -Depth 8) + "`n")

    $parts = ([uri]$BASE).Host.Split('.'); [array]::Reverse($parts)
    $card = [ordered]@{
        '$schema'   = 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json'
        name        = ($parts -join '.') + '/website'
        version     = '1.0.0'
        title       = 'Artisan Kode'
        description = 'Read-only: what Artisan Kode builds, how it works, its plans, contact details and pages.'
        websiteUrl  = "$BASE/"
        remotes     = @([ordered]@{ type = 'streamable-http'; url = "$BASE/mcp"; supportedProtocolVersions = @('2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26') })
    }
    & $save '.well-known/mcp/server-card' (($card | ConvertTo-Json -Depth 8) + "`n")
    # The older place and shape (SEP-1649), which some checkers still look for
    $old = [ordered]@{}
    foreach ($k in $card.Keys) { $old[$k] = $card[$k] }
    $old['serverInfo']   = [ordered]@{ name = 'artisan-kode-website'; title = 'Artisan Kode'; version = '1.0.0' }
    $old['transport']    = [ordered]@{ type = 'streamable-http'; endpoint = "$BASE/mcp" }
    $old['capabilities'] = [ordered]@{ tools = [ordered]@{ listChanged = $false } }
    & $save '.well-known/mcp/server-card.json' (($old | ConvertTo-Json -Depth 8) + "`n")
    $list = [ordered]@{
        specVersion = '0.9'
        entries = @([ordered]@{
            identifier = 'urn:air:' + ([uri]$BASE).Host + ':website:mcp'
            type = 'application/mcp-server-card+json'
            url = "$BASE/mcp/server-card"
        })
    }
    & $save '.well-known/ai-catalog.json' (($list | ConvertTo-Json -Depth 8) + "`n")
}

function Write-Css {
    <# One stylesheet for the browser, made from the readable files. #>
    $all = foreach ($n in 'base', 'layout', 'components', 'world') {
        [System.IO.File]::ReadAllText((Join-Path $root "assets/css/$n.css"))
    }
    $css = [regex]::Replace(($all -join "`n"), '(?s)/\*.*?\*/', '')
    $css = [regex]::Replace($css, '\s+', ' ')
    $css = [regex]::Replace($css, ' ?([{};,]) ?', '$1').Trim()
    [System.IO.File]::WriteAllText((Join-Path $root 'assets/css/site.css'), $css, (New-Object System.Text.UTF8Encoding $false))
    return $css
}

function Write-Js {
    <# Copies the scripts from _src/js to assets/js, made smaller where Node and
       terser are there (npm install in tools/). Without them it is a plain copy,
       which works just the same. #>
    $terser = Join-Path $root 'tools/node_modules/terser/bin/terser'
    $node = (Test-Path $terser) -and (Get-Command node -ErrorAction SilentlyContinue)
    $to = Join-Path $root 'assets/js'
    [void](New-Item -ItemType Directory -Force -Path $to)
    foreach ($f in Get-ChildItem (Join-Path $src 'js') -Filter '*.js') {
        $out = Join-Path $to $f.Name
        Copy-Item $f.FullName $out -Force
        if ($node) {
            $opts = @($terser, $f.FullName, '--compress', '--mangle', '--output', $out)
            if ($f.Name -ne 'agent-tools.js') { $opts += '--module' }
            & node $opts
            if ($LASTEXITCODE) { throw "Could not make $($f.Name) smaller" }
        }
    }
    if (-not $node) { Write-Host '  scripts copied as they are (npm install in tools/ makes them smaller)' }
}

function Use-SmallStills {
    <# Phones get a smaller copy (still-*-m.webp) of each still picture. #>
    param([string]$Html)
    return [regex]::Replace($Html, '<img src="/assets/img/(still-[a-z-]+)\.webp"[^>]*>',
        '<picture><source media="(max-width: 699px)" srcset="/assets/img/$1-m.webp">$0</picture>')
}

# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------

$shellPath = Join-Path $src 'shell.html'
if (-not (Test-Path $shellPath)) { throw "Missing $shellPath" }
$shell = [System.IO.File]::ReadAllText($shellPath)

$fragments = Get-ChildItem -Path (Join-Path $src 'pages') -Filter '*.html' | Sort-Object Name
if (-not $fragments) { throw 'No page fragments found in _src\pages\' }

# Articles, newest first. Each becomes a page of its own and a row on /articles.html.
$ARTICLE_LIST = ''; $ARTICLE_LINES = ''
$articles = @(Get-ChildItem -Path (Join-Path $src 'articles') -Filter '*.md' | ForEach-Object {
    if ($_.BaseName -cnotmatch '^[a-z-]+$') { throw "$($_.Name): an article's file name may hold only small letters and hyphens" }
    if ($fragments.BaseName -contains $_.BaseName) { throw "$($_.Name): there is already a page with that name" }
    [pscustomobject]@{ File = $_; Meta = (Read-Article -Path $_.FullName).Meta }
} | Sort-Object @{ Expression = { $_.Meta['date'] }; Descending = $true }, @{ Expression = { $_.File.Name } })
$ARTICLE_LIST = ($articles | ForEach-Object {
    '<section><h2><a href="/{0}.html">{1}</a></h2><p>{2}</p><p class="byline">{3}</p></section>' -f $_.File.BaseName, (ConvertTo-HtmlText $_.Meta['headline']), (ConvertTo-HtmlText $_.Meta['description']), (Format-Day $_.Meta['date'])
}) -join "`n      "
$ARTICLE_LINES = ($articles | ForEach-Object { "- [$($_.Meta['headline'])]($BASE/$($_.File.BaseName).html): $($_.Meta['description'])" }) -join "`n"
foreach ($a in $articles) { $SITEMAP[$a.File.BaseName] = @('yearly', '0.6') }
$fragments = @($fragments) + @($articles | ForEach-Object { $_.File })

$utf8 = New-Object System.Text.UTF8Encoding $false
$built = [System.Collections.ArrayList]@()

# Browsers keep the stylesheet and scripts for a year. A change to any of them
# changes this mark in their addresses, so every visitor gets the new ones.
$CSS = Write-Css
Write-Js
$bytes = foreach ($f in @('assets/css/site.css') + @(Get-ChildItem (Join-Path $root 'assets/js') -Filter '*.js' | Sort-Object Name | ForEach-Object { "assets/js/$($_.Name)" })) {
    [System.IO.File]::ReadAllText((Join-Path $root $f)).Replace("`r", '')
}
$sha = [System.Security.Cryptography.SHA256]::Create()
$VERSION = -join ($sha.ComputeHash($utf8.GetBytes($bytes -join '')) | Select-Object -First 5 | ForEach-Object { $_.ToString('x2') })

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
Write-LlmsFull -Fragments $fragments
Write-ForAgents -Fragments $fragments

Write-Host ''
Write-Host ("  {0} pages, sitemap.xml, robots.txt, llms.txt, llms-full.txt, site.css" -f $built.Count)
Write-Host ("  Canonical base: {0}" -f $BASE)

if ($SITE.PhoneIsPlaceholder -or $SITE.EmailIsPlaceholder) {
    Write-Host ''
    Write-Host '  Note: the phone or the email is still a placeholder. Set it in the' -ForegroundColor Yellow
    Write-Host '        $SITE block at the top of build.ps1, flip its' -ForegroundColor Yellow
    Write-Host '        IsPlaceholder flag to $false, then rebuild.' -ForegroundColor Yellow
}
Write-Host ''
