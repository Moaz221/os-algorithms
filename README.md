# OS // ALGORITHMS

An interactive project on operating-system algorithms: CPU scheduling, deadlock handling,
contiguous memory allocation, paging and page replacement.

Every algorithm runs in the browser as a deterministic simulation — a Gantt timeline you can
step through, a safety check that executes in front of you, page frames that crack on a fault.

No build step, no dependencies, no framework. Open `index.html` or visit the published site.

## Contents

| Chapter | Algorithms |
| --- | --- |
| Metrics | turnaround, waiting, response, throughput |
| CPU scheduling | FCFS, SJF, SRTF, Round Robin, Priority (non-preemptive), Priority (preemptive), Priority + RR |
| Deadlock | Banker's safety, resource-request, resource-allocation graph, wait-for graph, multi-instance detection |
| Contiguous allocation | first-fit, best-fit, worst-fit |
| Paging & segmentation | address translation, address width, segment limit checking |
| Page replacement | FIFO, Optimal, LRU, Belady's anomaly |

## Files

- `index.html` — the page
- `assets/style.css` — the visual system
- `assets/app.js` — boot sequence, navigation, metrics lab
- `assets/cpu.js` — scheduling engine and timeline
- `assets/deadlock.js` — the five deadlock procedures
- `assets/memory.js` — contiguous allocation
- `assets/paging.js` — translation, bit widths, segmentation
- `assets/replace.js` — page replacement and the fault curve
