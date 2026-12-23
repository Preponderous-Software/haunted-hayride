// The play milestones the browser game announces: each one once, at the moment
// a ride reaches it and not before.
#include <string>
#include <vector>

#include "ride/milestones.h"
#include <cstdio>

using namespace hayride;

static int failures = 0;
#define CHECK(cond)                                                          \
    do {                                                                     \
        if (!(cond)) {                                                       \
            ++failures;                                                      \
            std::fprintf(stderr, "%s:%d: CHECK failed: %s\n", __FILE__, __LINE__, #cond); \
        }                                                                    \
    } while (0)

int main() {
    using L = std::vector<std::string>;
    Milestones milestones;
    L said;
    std::vector<float> at;
    std::vector<int> spooks;
    const Ride* ride = nullptr;
    const auto watch = [&] {
        milestones.watch(milestonesReached(*ride), [&](const char* id) {
            said.push_back(id);
            at.push_back(ride->progress());
            spooks.push_back(ride->caught());
        });
    };

    // A ride sat through with the light off: half way and the end, nothing caught.
    Ride idle(0);
    ride = &idle;
    watch();
    CHECK(said.empty());
    for (int i = 0; i < 60 * 600 && !idle.finished(); ++i) {
        idle.step(1.0f / 60.0f, Aim{});
        watch();
        if (idle.progress() < 0.5f) CHECK(said.empty());
    }
    CHECK(said == (L{"half-way", "ride-finished"}));

    // A ride with the light following the spooks catches them all.
    said.clear();
    spooks.clear();
    milestones = Milestones{};
    Ride lit(0);
    ride = &lit;
    for (int i = 0; i < 60 * 600 && !lit.finished(); ++i) {
        lit.step(1.0f / 60.0f, autopilotAim(lit));
        watch();
        if (lit.caught() == 0) CHECK(said.empty());
        if (!lit.finished()) CHECK(said.size() <= 2);
    }
    CHECK(lit.caught() == lit.total());
    CHECK(said == (L{"first-spook", "half-way", "ride-finished", "every-spook"}));
    CHECK(!spooks.empty() && spooks.front() == 1);
    // A second ride says nothing twice.
    Ride again(1);
    ride = &again;
    watch();
    CHECK(said.size() == 4);
    return failures == 0 ? 0 : 1;
}
