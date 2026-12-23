// Play milestones: how far a player has got, in the order they are met. The
// rules know nothing about them; the browser game watches the ride and tells
// the arcade's page about each one once (app/web_main.cpp).
#pragma once

#include "ride/ride.h"

namespace hayride {

constexpr const char* kMilestoneIds[] = {"first-spook", "half-way", "ride-finished", "every-spook"};

// The ones this ride has reached: bit i for kMilestoneIds[i].
inline unsigned milestonesReached(const Ride& r) {
    const bool reached[] = {
        r.caught() > 0,
        r.progress() >= 0.5f,
        r.finished(),
        r.finished() && r.caught() == r.total()};
    unsigned bits = 0, bit = 1;
    for (bool met : reached) {
        if (met) bits |= bit;
        bit <<= 1;
    }
    return bits;
}

class Milestones {
public:
    // Marks these as already told.
    void start(unsigned reached) { announced_ |= reached; }
    // Calls announce(id) for each milestone reached for the first time.
    template <class Announce>
    void watch(unsigned reached, Announce announce) {
        const unsigned fresh = reached & ~announced_;
        announced_ |= reached;
        unsigned bit = 1;
        for (const char* id : kMilestoneIds) {
            if (fresh & bit) announce(id);
            bit <<= 1;
        }
    }

private:
    unsigned announced_ = 0;
};

}  // namespace hayride
