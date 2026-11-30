/** PROGRESSO (GESTOR) — GET /progresso: evolução por setor e ranking (Figma: "Progresso - Gestor"). */
$(function () {
  var sessao = protegerPagina(['gestor']);
  if (!sessao) return;
  montarLayout(sessao, 'progresso');

  /* ---------------------------------------------------------------- estado */

  var TODOS = 'todos';      // mesma chave da série da equipe inteira em dailyHours
  var filtros = { setor: TODOS, de: null, ate: null };   // o setor filtra gráfico, ranking e cards; o período, só o gráfico
  var progresso = null;     // indicadores e ranking
  var dashboard = null;     // datas e horas diárias por setor (mesma resposta da API)
  var setores = [];
  var grafico = null;

  /* ---------------------------------------------------------------- carga */

  buscarProgresso()
    .then(function (dados) {
      progresso = dados;
      dashboard = dados;
      setores = dados.sectors;

      $('#filtro-setor').append(setores.map(function (s) {
        return '<option value="' + esc(s.id) + '">Setor: ' + esc(s.name) + '</option>';
      }).join('')).val(TODOS);

      desenhar();
    })
    .catch(mostrarErroDaPagina);

  /* ---------------------------------------------------------------- desenho */

  function periodo() {
    return { de: filtros.de || dashboard.periodDefault.from, ate: filtros.ate || dashboard.periodDefault.to };
  }

  function desenhar() {
    var p = periodo();
    $('#botao-periodo').attr('aria-label', 'Período: ' + formatDate(p.de) + ' a ' + formatDate(p.ate));
    $('#botao-periodo [data-range-label]').text(formatDate(p.de) + ' - ' + formatDate(p.ate));

    // Duas linhas: horas totais e de desenvolvimento por dia do setor escolhido (ou da equipe, em "todos")
    var horas = (dashboard.dailyHours || {})[filtros.setor] || {};
    desenharGrafico(seriesHoras(dashboard.dates, function (key) { return horas[key]; }, p.de, p.ate));

    var lista = rankingFiltrado();
    desenharKpis(lista);
    desenharRanking(lista);
  }

  /** Colaboradores do setor escolhido (todos, em "Todos os setores"). */
  function rankingFiltrado() {
    if (filtros.setor === TODOS) return progresso.ranking;
    var nomeDoSetor = (setores.filter(function (s) { return s.id === filtros.setor; })[0] || {}).name;
    return progresso.ranking.filter(function (r) {
      return r.sectorId !== undefined ? r.sectorId === filtros.setor : r.sector === nomeDoSetor;
    });
  }

  /**
   * Cards do setor escolhido, com as mesmas contas do back-end. Em "Todos os setores",
   * ou se a API não mandar enrollments/progressSum/hoursExact (ex.: dados locais), usa os kpis prontos.
   */
  function desenharKpis(lista) {
    var temDetalhe = progresso.ranking.every(function (r) {
      return 'enrollments' in r && 'progressSum' in r && 'hoursExact' in r;
    });
    if (filtros.setor === TODOS || !temDetalhe) {
      $('#kpis').html(progresso.kpis.map(kpiLeft).join(''));
      return;
    }

    var matriculas = 0, somaPercentual = 0, concluidos = 0, horas = 0;
    lista.forEach(function (r) {
      matriculas += r.enrollments;
      somaPercentual += r.progressSum;
      concluidos += r.completed;
      horas += r.hoursExact;
    });
    var pessoas = lista.length;
    var progressoGeral = matriculas ? Math.round(somaPercentual / matriculas) : 0;
    var mediaHoras = pessoas ? horas / pessoas : 0;
    var taxa = matriculas ? Math.round(100 * concluidos / matriculas) : 0;

    $('#kpis').html([
      { label: 'Progresso Geral', value: progressoGeral + '%', note: 'Média das matrículas do setor' },
      { label: 'Média de Horas', value: mediaHoras.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + 'h', note: 'Concluídos + em andamento, por colaborador do setor' },
      { label: 'Taxa de Conclusão', value: taxa + '%', note: 'Proporção de matrículas concluídas no setor' },
      { label: 'Colaboradores Ativos', value: String(pessoas), note: 'Neste setor' }
    ].map(kpiLeft).join(''));
  }

  function desenharGrafico(grafHoras) {
    if (grafico) { grafico.destroy(); grafico = null; }
    $('#legenda').html(legend(LINHAS_HORAS));
    if (!dashboard.dates.length || !grafHoras.categories.length) {
      $('#grafico-progresso').html(emptyState({ title: 'Sem dados no período', text: 'Escolha outro intervalo de datas.', iconName: 'calendar' }));
      return;
    }
    $('#grafico-progresso').empty();
    grafico = areaChart(document.getElementById('grafico-progresso'), {
      categories: grafHoras.categories,
      series: grafHoras.series,
      height: 280,
      formatX: function (c) { return formatDate(c, 'DD/MM'); },
      formatTitle: function (c) { return formatDate(c); },
      formatY: formatHours,
      ariaLabel: filtros.setor === TODOS ? 'Evolução do desenvolvimento da equipe' : 'Evolução do desenvolvimento do setor'
    });
  }

  function desenharRanking(lista) {
    if (!lista.length) {
      $('#ranking').html(emptyState({ title: filtros.setor === TODOS ? 'Sem colaboradores na equipe' : 'Sem colaboradores neste setor', iconName: 'users' }));
      return;
    }
    $('#ranking').html('<div class="table-wrap"><table class="table responsive-table">' +
      '<caption class="sr-only">Ranking de colaboradores</caption>' +
      '<thead><tr><th scope="col">#</th><th scope="col">Colaborador</th><th scope="col">Setor</th><th scope="col">Progresso</th><th scope="col">Horas</th><th scope="col">Concluídos</th><th scope="col" class="cell-right"><span class="sr-only">Ações</span></th></tr></thead><tbody>' +
      lista.map(function (r, i) {
        return '<tr><td data-label="Posição" class="cell-strong">' + (i + 1) + 'º</td>' +
          '<td data-label="Colaborador">' + userCell(r.name) + '</td><td data-label="Setor">' + esc(r.sector) + '</td>' +
          '<td data-label="Progresso">' + progressInline(r.progress, { max: 120, label: r.name + ': ' + r.progress + '%' }) + '</td>' +
          '<td data-label="Horas">' + r.hours + 'h</td><td data-label="Concluídos">' + r.completed + '</td>' +
          '<td class="cell-right" data-label="Detalhes"><a class="btn btn--ghost btn--icon" href="detalhes-colaborador.html?id=' + encodeURIComponent(r.collaboratorId) + '" aria-label="Ver detalhes de ' + esc(r.name) + '">' + icon('eye', { size: 18 }) + '</a></td></tr>';
      }).join('') + '</tbody></table></div>');
  }

  /* ---------------------------------------------------------------- interações */

  $('#filtro-setor').on('change', function () { filtros.setor = $(this).val(); desenhar(); });

  $('#botao-periodo').on('click', function () {
    var p = periodo();
    abrirPeriodo(this, p.de, p.ate, function (novo) {
      filtros.de = novo.from;
      filtros.ate = novo.to;
      desenhar();
    });
  });
});
