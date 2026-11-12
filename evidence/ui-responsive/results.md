# Responsive measurement matrix

Base http://localhost:3100. 154 runs, 0 failing, 0 hydration errors.
Each cell: pass or FAIL, document.scrollWidth/innerWidth, smallest interactive target in px.
The 44 px target rule is enforced at widths <= 1024; wider widths must meet 24 px.

| Route | State | 320 px | 375 px | 768 px | 1024 px | 1280 px | 1440 px | 1920 px |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| / | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /about | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /demo | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /projects | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /projects/new | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /projects/new/analysis | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /settings | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /states | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /usher | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio/audit | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio/export | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio/listen | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /this-route-does-not-exist | default | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | reject-dialog | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | approve-all-dialog | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | command-menu | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | pane-cues | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | pane-player | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | pane-inspect | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | mid-edit | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
| /studio | keyboard-map | pass 320/320 min 44 | pass 375/375 min 44 | pass 768/768 min 44 | pass 1024/1024 min 44 | pass 1280/1280 min 24 | pass 1440/1440 min 24 | pass 1920/1920 min 24 |
