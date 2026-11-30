/** DASHBOARD DO COLABORADOR — GET /dashboard/colaborador + GET /me/cursos (Figma: "Dashboard - Colaborador"). */
$(function () {
  var sessao = protegerPagina(['colaborador']);
  if (!sessao) return;
  montarLayout(sessao, 'dashboard');

  /* ---------------------------------------------------------------- estado */

  var filtros = { categoria: 'Todos', de: null, ate: null };
  var dados = null;
  var matriculas = null;
  var grafico = null;

  /* ---------------------------------------------------------------- carga */

  $('#saudacao').text('Olá, ' + firstName(sessao.name) + '!');

  Promise.all([buscarDashboardColaborador(), buscarMatriculas(sessao.id)])
    .then(function (r) {
      dados = r[0];
      matriculas = r[1];
      desenhar();
    })
    .catch(mostrarErroDaPagina);

  /* ---------------------------------------------------------------- desenho */

  function periodo() {
    return { de: filtros.de || dados.periodDefault.from, ate: filtros.ate || dados.periodDefault.to };
  }

  function desenhar() {
    var visao = dados.colaborador;
    var p = periodo();

    $('#subtitulo').text(visao.subtitle);
    $('#botao-periodo').attr('aria-label', 'Período: ' + formatDate(p.de) + ' a ' + formatDate(p.ate));
    $('#botao-periodo [data-range-label]').text(formatDate(p.de) + ' - ' + formatDate(p.ate));

    $('#kpis').html(visao.kpis.map(kpiCenter).join(''));

    var meta = visao.goal;
    if (meta) {
      var pct = Math.round((meta.doneHours / meta.planHours) * 100);
      $('#goal-title').text(meta.title);
      $('#meta-texto').text(meta.text);
      $('#meta-progresso').html(
        '<div class="goal__labels"><strong>' + pct + '% Concluído</strong><span>' + meta.doneHours + 'h / ' + meta.planHours + 'h</span></div>' +
        progressBar(pct, { height: 8, label: 'Meta do mês: ' + pct + '%' }));
    } else {
      // regra da meta mensal ainda não definida
      $('#goal-title').text('Meu Desenvolvimento do Mês');
      $('#meta-texto').text('A meta mensal de horas ainda não foi definida.');
      $('#meta-progresso').empty();
    }

    // Cursos em andamento da categoria escolhida, no máximo 4
    var emAndamento = matriculas.items.filter(function (c) { return c.status === 'Em andamento'; });
    var lista = emAndamento.filter(function (c) { return filtros.categoria === 'Todos' || c.category === filtros.categoria; }).slice(0, 4);
    $('#lista-cursos').html(lista.length
      ? lista.map(function (c) {
          return '<li><div class="course-progress-list__row"><span>' + esc(c.title) + '</span><strong>' + Math.round(c.progress) + '%</strong></div>' +
            progressBar(c.progress, { label: c.title + ': ' + Math.round(c.progress) + '%' }) + '</li>';
        }).join('')
      : '<li>' + emptyState({ title: 'Nenhum curso nesta categoria', iconName: 'book-open' }) + '</li>');

    desenharGrafico(visao, p);
  }

  function desenharGrafico(visao, p) {
    if (grafico) { grafico.destroy(); grafico = null; }
    $('#legenda-evolucao').html(legend(LINHAS_HORAS));
    // Duas linhas: horas totais (HORAS_TOTAL) e horas de desenvolvimento (HORAS_DESENVOLVIMENTO)
    var pontos = visao.evolution;
    var grafHoras = seriesHoras(
      pontos.map(function (x) { return x.date; }),
      function (key) { return pontos.map(function (x) { return x[key]; }); },
      p.de, p.ate);
    if (!pontos.length || !grafHoras.categories.length) {
      $('#grafico-evolucao').html(emptyState({ title: 'Sem registros de horas no período', iconName: 'calendar' }));
      return;
    }
    $('#grafico-evolucao').empty();
    grafico = areaChart(document.getElementById('grafico-evolucao'), {
      categories: grafHoras.categories,
      series: grafHoras.series,
      height: 210,
      formatX: function (c) { return formatDate(c, 'DD/MM'); },
      formatTitle: function (c) { return formatDate(c); },
      formatY: formatHours,
      ariaLabel: 'Evolução do meu desenvolvimento por dia'
    });
  }

  /* ---------------------------------------------------------------- interações */

  $('#botao-periodo').on('click', function () {
    var p = periodo();
    abrirPeriodo(this, p.de, p.ate, function (novo) {
      filtros.de = novo.from;
      filtros.ate = novo.to;
      desenhar();
    });
  });

  $('#botao-filtros').on('click', function () {
    var categorias = ['Todos'].concat(matriculas.items.filter(function (c) { return c.status === 'Em andamento'; })
      .map(function (c) { return c.category; }).filter(function (c, i, arr) { return arr.indexOf(c) === i; }));
    openModal({
      title: 'Filtros',
      description: 'Escolha a categoria dos cursos exibidos.',
      confirmLabel: 'Aplicar filtros',
      body: '<label class="field"><span class="field__label">Categoria do curso</span><span class="select select--field"><select name="category" data-autofocus>' +
        categorias.map(function (c) { return '<option' + (c === filtros.categoria ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
        '</select>' + icon('chevron-down', { size: 14 }) + '</span></label>',
      onSubmit: function (form) {
        filtros.categoria = form.elements.category.value;
        desenhar();
      }
    });
  });
});
