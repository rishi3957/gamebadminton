# V144: Self Court Sensitivity

Settings → Controls → Customize Touch Controls includes a separate **Self Court Sensitivity** slider, 20–1000%, initially 200%. Original Swipe Sensitivity remains independently adjustable; 100% Self Court restores the old travel mapping.

A calibrated swipe budgets travel in metres. If contact happens d metres from the net and Self Court gain is g, the swipe budget required to reach the net is d/g. Until then actual travel equals budget × g; beyond the net, remaining swipe metres translate 1:1 to opposite-court depth. The same trajectory solver and 16.75m request cap apply. Zero/insufficient swipe still faults naturally, serving still requires diagonal and legal service-box landing. Speed, angle, stroke intent and normal contact checks remain independent.

Gesture-start calibration travels with the guest's input; the host applies it at actual contact, and the HUD confirms authoritative distance. Missing sensitivity in older inputs is treated as 100%. The pause menu stays compact.
