% ==============================================================================
% DECLARAÇÕES E CONFIGURAÇÕES INICIAIS
% ==============================================================================

% Declaração de predicados dinâmicos para permitir a manipulação de factos em tempo de execução.
% shortest_delay/3: Guarda a melhor solução encontrada pelo Brute Force.
% vessel/5: Representa os dados dos navios carregados.
% best_multicrane_sol/3: Guarda a melhor solução para múltiplas gruas (se usado).
% current_best/5: Usado pelo algoritmo Greedy para guardar temporariamente o melhor candidato.
:- dynamic shortest_delay/3.
:- dynamic vessel/5.
:- dynamic best_multicrane_sol/3.
:- dynamic current_best/5.

% Limpa quaisquer factos de navios que possam ter sobrado de execuções anteriores.
:- retractall(vessel(_,_,_,_,_)).

% Carrega os factos do ficheiro 'data.pl'.
% Certifica-te que este ficheiro existe na mesma diretoria.
:- consult('data.pl').

% ==============================================================================
% PREDICADOS AUXILIARES DE CÁLCULO DE TEMPO
% ==============================================================================

% calculate_vessel_timing(+Vessel, +EndPrevSeq, -WaitTime, -TInActual, -ToutActual)
% Calcula os tempos operacionais de um navio com base no momento em que o anterior terminou.
%
% Argumentos:
%   Vessel: O identificador do navio.
%   EndPrevSeq: O tempo em que a operação do navio anterior terminou.
%   WaitTime: Tempo de espera calculado (Atraso).
%   TInActual: Tempo real de início da operação.
%   ToutActual: Tempo real de fim da operação.
calculate_vessel_timing(Vessel, EndPrevSeq, WaitTime, TInActual, ToutActual) :-
    vessel(Vessel, TIn, _, TUnload, TLoad),
    % 1. Calcula TInActual: É o máximo entre a chegada (TIn) e quando o cais fica livre (EndPrevSeq + 1).
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    % 2. Calcula ToutActual: Início + Duração da descarga e carga.
    ToutActual is TInActual + TUnload + TLoad - 1,
    % 3. Restrição Hard: Verifica se a operação termina dentro do dia (<= 24h).
    ToutActual =< 24,
    % 4. Calcula WaitTime (Delay): Diferença entre quando começou e quando chegou.
    (TInActual > TIn -> WaitTime is TInActual - TIn ; WaitTime is 0).

% ==============================================================================
% TEMPORIZAÇÃO DE SEQUÊNCIA (Usado pelo Brute Force)
% ==============================================================================

% sequence_temporization(+ListaNavios, -SequenciaComTempos)
% Recebe uma lista de navios (uma permutação) e calcula os tempos para toda a sequência.
sequence_temporization(LV, SeqTriplets):-
    sequence_temporization1(0, LV, SeqTriplets).

% Caso Recursivo: Sucesso
% O navio cabe no tempo (ToutActual <= 24). Adiciona à lista final e continua.
sequence_temporization1(EndPrevSeq,[V|LV],[(V,TInActual,ToutActual)|SeqTriplets]):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual =< 24,
    sequence_temporization1(ToutActual,LV,SeqTriplets).

% Caso Recursivo: Falha (Descarte)
% O navio excede as 24h. É ignorado na sequência final (simulação de "não atendido").
sequence_temporization1(EndPrevSeq,[V|LV],SeqTriplets):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual > 24, !,
    sequence_temporization1(EndPrevSeq,LV,SeqTriplets).

% Caso Base: Lista vazia.
sequence_temporization1(_,[],[]).

% ==============================================================================
% ALGORITMO GREEDY (GULOSO) - Lógica de Seleção
% ==============================================================================

% find_best_greedy_vessel(+ListaNavios, +FimAnterior, -MelhorNavio, -InicioMelhor, -FimMelhor)
% Percorre a lista de navios disponíveis e escolhe o "melhor" para ser processado a seguir.
%
% Estratégia de Decisão:
% 1. Prioridade Máxima: Tempo de Chegada (FIFO). Quem chegou primeiro tem prioridade.
% 2. Desempate: Duração da Operação (SPT). Se chegaram à mesma hora, atende o mais rápido.
%
% Implementação: Utiliza um "Failure Driven Loop" (Ciclo de Falha) com assert/retract
% para evitar recursão pesada e uso excessivo de memória na seleção.
find_best_greedy_vessel(LV, EndPrevSeq, BestVessel, BestTIn, BestTout) :-
    % Inicializa o "melhor atual" com valores dummy (pior cenário possível).
    asserta(current_best(none, 99999, 99999, 0, 0)),

    (
        % Itera sobre cada navio da lista
        member(V, LV),

        % Tenta calcular os tempos (se passar das 24h, falha e salta para o próximo)
        calculate_vessel_timing(V, EndPrevSeq, _Wait, Start, End),
        vessel(V, TIn, _, TUnload, TLoad),
        Duration is TUnload + TLoad,

        % Recupera o melhor encontrado até agora
        current_best(_, BestTInSoFar, BestDurationSoFar, _, _),

        % --- LÓGICA DE DECISÃO ---
        (
            % Caso 1: O navio atual chegou ANTES do melhor registado.
            TIn < BestTInSoFar
        ;
            % Caso 2: Chegou à mesma hora, mas é mais rápido a processar.
            (TIn =:= BestTInSoFar, Duration < BestDurationSoFar)
        ),

        % Se for melhor, atualiza o facto dinâmico current_best
        retract(current_best(_, _, _, _, _)),
        asserta(current_best(V, TIn, Duration, Start, End)),

        % Força o backtracking para testar o próximo navio da lista
        fail
    ;
        % Quando terminar a lista, sucede.
        true
    ),

    % Recupera o vencedor final e os seus tempos calculados.
    retract(current_best(BestVessel, _, _, BestTIn, BestTout)),
    % Garante que encontrámos pelo menos um navio válido.
    BestVessel \== none.

% sequence_greedy(-SeqTriplets)
% Ponto de entrada para o algoritmo Greedy.
sequence_greedy(SeqTriplets) :-
    % Carrega todos os navios da BD para uma lista.
    findall(V, vessel(V, _, _, _, _), AllVessels),

    % Ordena a lista inicial por tempo de chegada.
    % Isto não é estritamente necessário para o find_best funcionar, mas torna
    % o algoritmo mais eficiente pois encontra o melhor candidato mais cedo.
    findall(TIn-V, (member(V, AllVessels), vessel(V, TIn, _, _, _)), Pairs),
    keysort(Pairs, SortedPairs),
    findall(V, member(_-V, SortedPairs), SortedVessels),

    % Inicia a recursão para construir a sequência.
    sequence_greedy_aux(0, SortedVessels, SeqTriplets).

% sequence_greedy_aux(+FimAnterior, +NaviosPendentes, -SequenciaFinal)
% Constrói a sequência passo a passo.
sequence_greedy_aux(EndPrevSeq, PendingVessels, FinalSeq) :-
    % Tenta encontrar o próximo melhor navio
    ( find_best_greedy_vessel(PendingVessels, EndPrevSeq, BestV, TInActual, ToutActual) ->

        % SUCESSO: Encontrou um navio.
        % 1. Remove-o da lista de pendentes.
        select(BestV, PendingVessels, RemainingVessels),

        % 2. Constrói a lista. IMPORTANTE: A construção acontece aqui para garantir
        % que só adicionamos elementos válidos e instanciados.
        FinalSeq = [(BestV, TInActual, ToutActual) | RestSeq],

        % 3. Chama recursivamente para o resto dos navios.
        sequence_greedy_aux(ToutActual, RemainingVessels, RestSeq)
    ;
        % FALHA: Nenhum dos navios restantes cabe no tempo (todos excedem 24h).
        % Termina a lista aqui.
        writeln('Info: Navios restantes ignorados por excederem 24h.'),
        FinalSeq = []
    ).

% ==============================================================================
% CÁLCULO DE DELAY E FORMATAÇÃO DE OUTPUT
% ==============================================================================

% obtain_seq_greedy_delay(-Sequencia, -DelayTotal)
% Wrapper que executa o Greedy e calcula o atraso total.
obtain_seq_greedy_delay(SeqTriplets, SShortestDelay) :-
    sequence_greedy(SeqTriplets),
    sum_delays(SeqTriplets, SShortestDelay), !.

% sum_delays(+Sequencia, -Soma)
% Soma os atrasos individuais de cada navio na sequência.
sum_delays([],0).
sum_delays([(V,TInActual,_)|LV],S):-
    vessel(V,TIn,_,_,_),
    % Proteção: verifica se TInActual é um número antes de comparar (evita erros de instanciação).
    number(TInActual),
    (TInActual > TIn -> SV is TInActual - TIn ; SV is 0),
    sum_delays(LV,SLV),
    S is SV + SLV.

% obtain_seq_shortest_delay(...)
% Ponto de entrada específico para correr o Greedy e mostrar resultados formatados.
obtain_seq_shortest_delay(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    obtain_seq_greedy_delay(SeqBetterTriplets, SShortestDelay),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('      GREEDY ALGORITHM RESULTS          '), nl,
    write('========================================'), nl,
    format('Assigned Dock: ~w~n', [Dock]),
    format('Assigned Staff: ~w~n', [StaffList]),
    format('Assigned Cranes: ~w~n', [CraneList]),
    nl,
    write('Greedy Sequence: '), write(SeqBetterTriplets), nl,
    write('Greedy Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate solution (Greedy): '), write(T), nl,
    write('========================================'), nl,
    !.

% ==============================================================================
% ALGORITMO BRUTE FORCE (FORÇA BRUTA)
% ==============================================================================

% obtain_seq_shortest_delay_bruteforce(...)
% Ponto de entrada para o algoritmo exaustivo.
% Gera todas as permutações e encontra a ótima.
obtain_seq_shortest_delay_bruteforce(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    % Executa o loop de permutações
    (obtain_seq_shortest_delay_bruteforce1 ; true),
    % Recupera o melhor resultado guardado no facto dinâmico
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('    BRUTE FORCE ALGORITHM RESULTS       '), nl,
    write('========================================'), nl,
    format('Assigned Dock: ~w~n', [Dock]),
    format('Assigned Staff: ~w~n', [StaffList]),
    format('Assigned Cranes: ~w~n', [CraneList]),
    nl,
    write('Best Sequence (Brute Force): '), write(SeqBetterTriplets), nl,
    write('Shortest Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate optimal solution: '), write(T), nl,
    write('========================================'), nl.

% Loop interno do Brute Force
obtain_seq_shortest_delay_bruteforce1 :-
    % Inicializa o melhor delay com um valor muito alto.
    asserta(shortest_delay(_,100000,0)),
    findall(V, vessel(V,_,_,_,_), LV), !,
    % Gera todas as permutações possíveis da lista de navios.
    permutation(LV, SeqV),
    % Calcula os tempos para a permutação atual.
    sequence_temporization(SeqV, SeqTriplets),
    % Soma os atrasos.
    sum_delays(SeqTriplets, S),
    length(SeqTriplets, L),
    % Compara com o melhor encontrado até agora e atualiza se for melhor.
    compare_shortest_delay(SeqTriplets, S, L),
    % Força falha para tentar a próxima permutação.
    fail.

% Atualiza o shortest_delay se a nova solução for melhor (menor atraso).
compare_shortest_delay(SeqTriplets,S,L):-
    shortest_delay(_,SLower,LLower),
    ( (S < SLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; (S =:= SLower, L > LLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; true).

% ==============================================================================
% FUNÇÕES DE IMPRESSÃO E FORMATAÇÃO
% ==============================================================================

vessel_delay((V, TInActual, _), Delay) :-
    vessel(V, TIn, _, _, _),
    (TInActual > TIn -> Delay is TInActual - TIn ; Delay is 0).

print_vessel_delay((V, TInActual, ToutActual)) :-
    vessel(V, TIn, Tout, TUnload, TLoad),
    vessel_delay((V, TInActual, ToutActual), Delay),
    format('~w: TIn=~w, TInActual=~w, Tout=~w, ToutActual=~w, TUnload=~w, TLoad=~w, Delay=~w~n',
        [V, TIn, TInActual, Tout, ToutActual, TUnload, TLoad, Delay]).

show_seq_with_delays([]) :-
    writeln('Sequence is empty; nothing to show.').

show_seq_with_delays(SeqTriplets) :-
    writeln('Per-vessel details:'),
    writeln('--------------------------------'),
    maplist(print_vessel_delay, SeqTriplets),
    writeln('--------------------------------'),
    sum_delays(SeqTriplets, TotalDelay),
    format('Total delay: ~w~n', [TotalDelay]).

% ==============================================================================
% ADAPTAÇÃO PARA MÚLTIPLAS GRUAS (MULTI-CRANE SCHEDULING)
% ==============================================================================

% generate_schedule_for_sequence(...)
% Dada uma sequência de navios (já ordenada por tempo), distribui-os pelas gruas disponíveis.
% Utiliza a estratégia "Least Busy Crane" (atribui à grua que fica livre mais cedo).
generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, FinalSchedule, TotalDelay, FinalAllocation) :-
    length(CraneList, NumCranes),
    length(StaffList, NumStaff),
    % O número de recursos ativos é o mínimo entre gruas e equipas disponíveis.
    AvailableResources is min(NumCranes, NumStaff),
    % Cria uma lista de "Timelines" (cronogramas) iniciados a 0 para cada recurso.
    length(Timelines, AvailableResources),
    maplist(=(0), Timelines),
    % Inicia a distribuição dos navios.
    schedule_vessels(VesselSequence, Timelines, [], TempSchedule, [], TempAllocation),
    reverse(TempSchedule, FinalSchedule),
    reverse(TempAllocation, FinalAllocation),
    sum_delays(FinalSchedule, TotalDelay).

% schedule_vessels: Distribuição recursiva dos navios pelas timelines.
schedule_vessels([], _, FinalSchedule, FinalSchedule, FinalAllocation, FinalAllocation).
schedule_vessels([V|Vs], Timelines, AccSchedule, FinalSchedule, AccAllocation, FinalAllocation) :-
    vessel(V, TIn, _, TUnload, TLoad),
    OperationTime is TUnload + TLoad,
    % Encontra a melhor timeline (grua) para este navio.
    find_best_timeline(OperationTime, TIn, Timelines, TimelineIndex, TInActual, TEndActual),
    % Atualiza a timeline da grua escolhida.
    nth1(TimelineIndex, Timelines, _, TempTimelines),
    nth1(TimelineIndex, NewTimelines, TEndActual, TempTimelines),
    % Guarda o agendamento e a alocação.
    NewAccSchedule = [(V, TInActual, TEndActual)|AccSchedule],
    NewAccAllocation = [V-crane(TimelineIndex)|AccAllocation],
    schedule_vessels(Vs, NewTimelines, NewAccSchedule, FinalSchedule, NewAccAllocation, FinalAllocation).

% find_best_timeline: Encontra qual a grua que permite começar o trabalho mais cedo (Least Busy).
find_best_timeline(OperationTime, TIn, Timelines, BestIndex, BestTInActual, BestTEndActual) :-
    findall(
        (LastEndTime, StartTime)-Index-EndTime,
        (   nth1(Index, Timelines, LastEndTime),
            StartTime is max(TIn, LastEndTime + 1),
            EndTime is StartTime + OperationTime - 1
        ),
        PossibleSlots
    ),
    % Ordena as possibilidades para escolher a que termina/começa mais cedo.
    keysort(PossibleSlots, [_-BestIndex-BestTEndActual|_]),
    member((_, BestTInActual)-BestIndex-BestTEndActual, PossibleSlots).

% ==============================================================================
% RELATÓRIOS E MÉTRICAS (MULTI-CRANE)
% ==============================================================================

calculate_total_crane_hours(Schedule, TotalCraneHours) :-
    findall(
        OpTime,
        (   member((V, _, _), Schedule),
            vessel(V, _, _, TUnload, TLoad),
            OpTime is TUnload + TLoad
        ),
        OpTimes
    ),
    sum_list(OpTimes, TotalCraneHours).

show_crane_timeline_and_utilization(Schedule, Allocations) :-
    writeln('--- Crane Activity and Utilization ---'),
    % Agrupa os navios por grua.
    findall(
        CraneIndex-VesselInfo,
        (   member(V-crane(CraneIndex), Allocations),
            member((V, TIn, TOut), Schedule),
            vessel(V, _, _, TUnload, TLoad),
            OpTime is TUnload + TLoad,
            VesselInfo = V/TIn/TOut/OpTime
        ),
        GroupedByCrane
    ),
    keysort(GroupedByCrane, SortedGroups),
    group_pairs_by_key(SortedGroups, Timelines),

    % Imprime o relatório detalhado para cada grua.
    forall(member(CraneID-Vessels, Timelines), (
        findall(OpTime, member(_/_/_/OpTime, Vessels), HoursList),
        sum_list(HoursList, TotalHours),
        Utilization is round((TotalHours / 24) * 100),
        format('Crane ~w: (Worked: ~w hrs, Utilization: ~w%%)~n', [CraneID, TotalHours, Utilization]),
        write('  Timeline: '),
        forall(member(V/TIn/TOut/_, Vessels),
            format('[~w from H~w to H~w] ', [V, TIn, TOut])
        ),
        nl
    )).

% ==============================================================================
% PREDICADOS PRINCIPAIS DE ANÁLISE (USER STORIES)
% ==============================================================================

% start_analysis(...)
% Executa a análise baseada no Brute Force (V2).
% 1. Calcula a sequência ótima para 1 grua (Brute Force).
% 2. Aplica essa sequência aos recursos reais disponíveis (Multi-Crane).
% 3. Compara as métricas.
start_analysis(Dock, StaffList, CraneList) :-
    writeln('Executing resource-aware scheduling analysis...'), nl,
    write('=================================================='), nl,
    write('         VESSEL SCHEDULING ANALYSIS             '), nl,
    write('=================================================='), nl,

    (
        obtain_seq_shortest_delay_bruteforce_v2(Dock, StaffList, ['SingleCrane'], SingleCraneSchedule, SingleCraneDelay) ->
            maplist(arg(1), SingleCraneSchedule, VesselSequence),
            nl, writeln('--- SCENARIO 1: SINGLE-CRANE STRATEGY (OPTIMAL SEQUENCE) ---'),
            show_seq_with_delays(SingleCraneSchedule)
        ;
            writeln('Brute-force (V2) failed to find a sequence. Aborting.'),
            !, fail
    ),

    nl, writeln('--- SCENARIO 2: MULTI-CRANE STRATEGY (WITH AVAILABLE RESOURCES) ---'),
    length(StaffList, NumStaff),
    length(CraneList, NumCranes),
    format('Scheduling with Dock: ~w, Staff: ~w, Cranes: ~w~n', [Dock, NumStaff, NumCranes]),
    format('Using Optimal Sequence: ~w~n', [VesselSequence]),

    generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, MultiCraneSchedule, MultiCraneDelay, CraneAllocation),

    show_seq_with_delays(MultiCraneSchedule),
    show_crane_timeline_and_utilization(MultiCraneSchedule, CraneAllocation),

    nl, writeln('--- COMPARISON SUMMARY METRICS ---'),
    calculate_total_crane_hours(SingleCraneSchedule, SCHours),
    calculate_total_crane_hours(MultiCraneSchedule, MCHours),

    writeln('---------------------------------------------------------'),
    format('| Metric                  | Single-Crane | Multi-Crane (~w) |~n', [NumCranes]),
    writeln('---------------------------------------------------------'),
    format('| Total Delay (hours)     |~t~12w |~t~16w |~n', [SingleCraneDelay, MultiCraneDelay]),
    format('| Total Crane-Hours Used  |~t~12w |~t~16w |~n', [SCHours, MCHours]),
    writeln('---------------------------------------------------------'),

    write('=================================================='), nl,
    !.

% obtain_seq_shortest_delay_bruteforce_v2:
% Versão melhorada que usa nb_setval/nb_getval para preservar os dados de input
% (Dock, Staff, Crane) através do backtracking do Brute Force.
obtain_seq_shortest_delay_bruteforce_v2(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay) :-
    get_time(Ti),
    nb_setval(bruteforce_dock, Dock),
    nb_setval(bruteforce_staff, StaffList),
    nb_setval(bruteforce_cranes, CraneList),
    (obtain_seq_shortest_delay_bruteforce1 ; true),
    nb_getval(bruteforce_dock, SavedDock),
    nb_getval(bruteforce_staff, SavedStaff),
    nb_getval(bruteforce_cranes, SavedCranes),
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('    BRUTE FORCE ALGORITHM RESULTS (V2)    '), nl,
    write('========================================'), nl,
    format('Assigned Dock: ~w~n', [SavedDock]),
    format('Assigned Staff: ~w~n', [SavedStaff]),
    format('Assigned Cranes: ~w~n', [SavedCranes]),
    nl,
    write('Best Sequence (Brute Force): '), write(SeqBetterTriplets), nl,
    write('Shortest Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate optimal solution: '), write(T), nl,
    write('========================================'), nl.

% start_analysis_greedy(...)
% Executa a análise baseada no algoritmo Greedy (Heurístico).
% Útil para grandes volumes de dados onde o Brute Force é lento.
% 1. Calcula a sequência Greedy para 1 grua.
% 2. Aplica essa sequência aos recursos reais (Multi-Crane).
% 3. Compara as métricas.
start_analysis_greedy(Dock, StaffList, CraneList) :-
    writeln('Executing GREEDY resource-aware scheduling analysis...'), nl,
    write('=================================================='), nl,
    write('    VESSEL SCHEDULING ANALYSIS (GREEDY)   '), nl,
    write('=================================================='), nl,

    % --- Passo 1: Obter a sequência Greedy (Single Crane) ---
    get_time(Ti),
    ( obtain_seq_greedy_delay(GreedySchedule, GreedyDelay) ->
        get_time(Tf),
        T is Tf - Ti,
        maplist(arg(1), GreedySchedule, VesselSequence),
        nl, writeln('--- SCENARIO 1: SINGLE-CRANE STRATEGY (GREEDY SEQUENCE) ---'),
        format('Time to generate greedy sequence: ~w seconds~n', [T]),
        show_seq_with_delays(GreedySchedule)
    ;
        writeln('ERRO: O predicado obtain_seq_greedy_delay falhou.'),
        !, fail
    ),

    % --- Passo 2: Escalonar com Múltiplas Gruas ---
    nl, writeln('--- SCENARIO 2: MULTI-CRANE STRATEGY (WITH AVAILABLE RESOURCES) ---'),
    length(StaffList, NumStaff),
    length(CraneList, NumCranes),
    format('Scheduling with Dock: ~w, Staff: ~w, Cranes: ~w~n', [Dock, NumStaff, NumCranes]),

    generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, MultiCraneSchedule, MultiCraneDelay, CraneAllocation),

    show_seq_with_delays(MultiCraneSchedule),
    show_crane_timeline_and_utilization(MultiCraneSchedule, CraneAllocation),

    % --- Passo 3: Comparação ---
    nl, writeln('--- COMPARISON SUMMARY METRICS (GREEDY BASELINE) ---'),
    calculate_total_crane_hours(GreedySchedule, SCHours),
    calculate_total_crane_hours(MultiCraneSchedule, MCHours),

    writeln('---------------------------------------------------------'),
    format('| Metric                  | Single-Crane | Multi-Crane (~w) |~n', [NumCranes]),
    writeln('---------------------------------------------------------'),
    format('| Total Delay (hours)     |~t~12w |~t~16w |~n', [GreedyDelay, MultiCraneDelay]),
    format('| Total Crane-Hours Used  |~t~12w |~t~16w |~n', [SCHours, MCHours]),
    writeln('---------------------------------------------------------'),

    write('=================================================='), nl,
    !.