# Puts the leaderboard client (web/arcade-scores.js, vendored from
# arcade-social) inline in the page, after each link:
#   cmake -DHTML=<page> -DWEB=<repo web/ dir> -P web/arcade_scores.cmake
# Apart from strata_page.cmake, which is Strata's own file and stays as pinned.
file(READ "${HTML}" page)
string(REGEX MATCH "<script src=\"?arcade-scores\\.js\"?></script>" tag "${page}")
if(tag STREQUAL "")
  message(FATAL_ERROR "arcade_scores.cmake: no <script src=\"arcade-scores.js\"> tag in ${HTML}")
endif()
file(READ "${WEB}/arcade-scores.js" body)
string(FIND "${body}" "</script" closes)
if(NOT closes EQUAL -1)
  message(FATAL_ERROR "arcade_scores.cmake: arcade-scores.js contains </script and cannot go inline")
endif()
string(REPLACE "${tag}" "<script>/* arcade-scores.js */\n${body}</script>" page "${page}")
file(WRITE "${HTML}" "${page}")
