% Declare as dynamic if you plan to assert/retract at runtime
:- dynamic vessel/5.

%vessel(IMO, ArrivalTime,DepartureTime,UnloadingTime, LoadingTime)
vessel(zeus, 2, 12, 8, 3).
vessel(poseidon, 6, 10, 4, 0).
vessel(marenostrum, 24, 10, 0, 3).
vessel(nautilus, 10, 20, 4, 0).
vessel(floating, 14, 23, 5, 2).
vessel('2345674', 12, 12, 12, 12).
