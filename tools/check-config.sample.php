<?php
/* Settings for the live AI Presence Check.

   On the server, save this as artisan-check/config.php in the folder ABOVE
   public_html, so no visitor can open it. Paste each key between its quotes.
   Leave a key empty to leave that assistant out. Never put a real key in this
   sample or in git. */

return [
    // platform.openai.com, API keys. Set a monthly budget there as well.
    'openai_key'   => '',
    'openai_model' => 'gpt-6-luna',

    // aistudio.google.com, API keys. Google search needs a project with billing on.
    'gemini_key'   => '',
    'gemini_model' => 'gemini-3.5-flash-lite',

    // A check puts two questions to each assistant above.
    'checks_per_visitor' => 2,   // a day, for one visitor
    'checks_per_day'     => 40,  // a day, for everybody together
];
